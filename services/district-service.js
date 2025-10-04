'use strict';

class DistrictService {
  /**
   * @param {object} options
   * @param {import('../models')} options.models
   * @param {object} [options.logger]
   */
  constructor({ models, logger }) {
    if (!models) {
      throw new Error('DistrictService requires Sequelize models');
    }

    this.models = models;
    this.logger = logger;
  }

  log(level, message, meta) {
    if (this.logger && typeof this.logger[level] === 'function') {
      this.logger[level](message, meta);
    } else if (level === 'error') {
      console.error(`[DistrictService] ${message}`, meta || '');
    } else {
      console.log(`[DistrictService] ${message}`, meta || '');
    }
  }

  /**
   * Placeholder returning district assignments for a user.
   */
  async listUserDistricts({ userId }) {
    this.log('info', 'Listing user district assignments (stub)', { userId });

    return [
      {
        districtId: 'placeholder-district-id',
        name: 'Demo District',
        personas: ['teacher'],
        metadata: {},
      },
    ];
  }

  /**
   * Placeholder returning analytics snapshot.
   */
  async getAnalyticsOverview({ districtIds }) {
    this.log('info', 'Fetching analytics overview (stub)', { districtIds });

    return {
      totalRequests: 0,
      inProgress: 0,
      awaitingPickup: 0,
      outForDelivery: 0,
      completedToday: 0,
    };
  }
}

function createDistrictService(options) {
  return new DistrictService(options);
}

module.exports = {
  DistrictService,
  createDistrictService,
};