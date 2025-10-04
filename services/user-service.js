'use strict';

const { derivePersonasFromCleverRoles } = require('./role-mapping');

function getNested(source, pathArray, defaultValue) {
  return pathArray.reduce((value, key) => {
    if (value && typeof value === 'object' && key in value) {
      return value[key];
    }
    return undefined;
  }, source) ?? defaultValue;
}

function extractUserAttributes({ cleverUser }) {
  const roles = cleverUser?.roles || {};
  const email = cleverUser?.email || cleverUser?.primary_email || null;

  return {
    cleverUserId: cleverUser?.id,
    email,
    fullName: cleverUser?.name?.full || cleverUser?.name?.display || null,
    rolesJson: roles,
  };
}

function extractProfileName(profileData) {
  if (!profileData) {
    return null;
  }

  if (profileData?.name?.full) {
    return profileData.name.full;
  }

  const first = profileData?.name?.first;
  const last = profileData?.name?.last;

  if (first || last) {
    return [first, last].filter(Boolean).join(' ').trim() || null;
  }

  return profileData?.name?.display || null;
}

/**
 * UserService encapsulates persistence logic for Clever-sourced users and districts.
 */
class UserService {
  /**
   * @param {object} options
   * @param {import('../models')} options.models
   * @param {object} [options.logger]
   */
  constructor({ models, logger }) {
    if (!models) {
      throw new Error('UserService requires Sequelize models');
    }

    this.models = models;
    this.logger = logger;
  }

  log(level, message, meta) {
    if (this.logger && typeof this.logger[level] === 'function') {
      this.logger[level](message, meta);
    } else if (level === 'error') {
      console.error(`[UserService] ${message}`, meta || '');
    } else {
      console.log(`[UserService] ${message}`, meta || '');
    }
  }

  /**
   * Upserts district metadata using Clever response.
   * @param {object} options
   * @param {object} options.districtData
   * @param {import('sequelize').Transaction} options.transaction
   * @returns {Promise<import('sequelize').Model>}
   */
  async upsertDistrict({ districtData, transaction }) {
    const { District } = this.models;
    const cleverDistrictId = districtData?.data?.id;

    if (!cleverDistrictId) {
      throw new Error('Missing Clever district id in payload');
    }

    const name =
      districtData?.data?.name ||
      districtData?.data?.district?.name ||
      'Unknown District';

    const [district] = await District.findOrCreate({
      where: { cleverDistrictId },
      defaults: {
        name,
        metadata: districtData?.data || {},
      },
      transaction,
    });

    const updatedAttributes = {};
    if (district.name !== name) {
      updatedAttributes.name = name;
    }
    if (district.metadata !== districtData?.data) {
      updatedAttributes.metadata = districtData?.data || {};
    }

    if (Object.keys(updatedAttributes).length > 0) {
      await district.update(updatedAttributes, { transaction });
    }

    return district;
  }

  /**
   * Upserts the Clever user and persona assignments.
   * @param {object} options
   * @param {object} options.cleverData
   * @returns {Promise<object>}
   */
  async upsertUserFromCleverData({ cleverData }) {
    if (!cleverData) {
      throw new Error('cleverData payload is required');
    }

    const cleverUser = cleverData.user?.data;
    const profileData = cleverData.profile?.data;
    const roles = cleverUser?.roles || {};

    const personas = derivePersonasFromCleverRoles(roles);

    if (!cleverUser?.id) {
      throw new Error('Clever user data missing id');
    }

    const sequelize = this.models.sequelize;

    return sequelize.transaction(async (transaction) => {
      const district = await this.upsertDistrict({
        districtData: cleverData.district,
        transaction,
      });

      const userAttrs = extractUserAttributes({ cleverUser });
      if (!userAttrs.fullName) {
        userAttrs.fullName = extractProfileName(profileData);
      }

      const { User } = this.models;
      const [user, created] = await User.findOrCreate({
        where: { cleverUserId: userAttrs.cleverUserId },
        defaults: {
          ...userAttrs,
          defaultDistrictId: district.id,
        },
        transaction,
      });

      const updatePayload = {};
      if (user.email !== userAttrs.email) {
        updatePayload.email = userAttrs.email;
      }
      if (user.fullName !== userAttrs.fullName) {
        updatePayload.fullName = userAttrs.fullName;
      }
      if (JSON.stringify(user.rolesJson) !== JSON.stringify(userAttrs.rolesJson)) {
        updatePayload.rolesJson = userAttrs.rolesJson;
      }
      if (!user.defaultDistrictId && district.id) {
        updatePayload.defaultDistrictId = district.id;
      }
      updatePayload.lastLoginAt = new Date();

      if (Object.keys(updatePayload).length > 0) {
        await user.update(updatePayload, { transaction });
      }

      await this.upsertDistrictAssignments({
        user,
        district,
        personas,
        transaction,
      });

      this.log('info', 'User upserted from Clever data', {
        cleverUserId: user.cleverUserId,
        districtId: district.id,
        personas,
        created,
      });

      return {
        user,
        district,
        personas,
      };
    });
  }

  /**
   * Ensures district_user assignments exist for derived personas.
   * @param {object} options
   * @param {import('sequelize').Model} options.user
   * @param {import('sequelize').Model} options.district
   * @param {string[]} options.personas
   * @param {import('sequelize').Transaction} options.transaction
   */
  async upsertDistrictAssignments({ user, district, personas, transaction }) {
    const { DistrictUser } = this.models;

    const existingAssignments = await DistrictUser.findAll({
      where: {
        userId: user.id,
        districtId: district.id,
      },
      transaction,
    });

    const existingPersonas = new Set(existingAssignments.map((assignment) => assignment.persona));

    const upserts = personas.map(async (persona) => {
      if (!existingPersonas.has(persona)) {
        await DistrictUser.create(
          {
            userId: user.id,
            districtId: district.id,
            persona,
            assignedAt: new Date(),
          },
          { transaction },
        );
      }
    });

    await Promise.all(upserts);
  }

  /**
   * Builds the session payload stored after successful login.
   * @param {object} options
   * @param {import('sequelize').Model} options.user
   * @param {import('sequelize').Model} options.district
   * @param {string[]} options.personas
   * @returns {object}
   */
  buildSessionPayload({ user, district, personas }) {
    return {
      userId: user.id,
      cleverUserId: user.cleverUserId,
      defaultDistrictId: user.defaultDistrictId,
      districtId: district.id,
      personas,
      fullName: user.fullName,
      email: user.email,
      roles: user.rolesJson,
      issuedAt: Date.now(),
    };
  }
}

function createUserService(options) {
  return new UserService(options);
}

module.exports = {
  UserService,
  createUserService,
};