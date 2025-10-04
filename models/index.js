const path = require('path');
const { Sequelize, DataTypes } = require('sequelize');
const { sequelize } = require(path.join(__dirname, '..', 'config', 'database'));

const db = {};

const User = sequelize.define(
  'User',
  {
    id: {
      type: DataTypes.UUID,
      defaultValue: DataTypes.UUIDV4,
      primaryKey: true,
    },
    cleverUserId: {
      type: DataTypes.STRING,
      allowNull: false,
      unique: true,
      field: 'clever_user_id',
    },
    defaultDistrictId: {
      type: DataTypes.UUID,
      allowNull: true,
      field: 'default_district_id',
    },
    email: {
      type: DataTypes.STRING,
      allowNull: true,
      validate: {
        isEmail: true,
      },
    },
    fullName: {
      type: DataTypes.STRING,
      allowNull: true,
      field: 'full_name',
    },
    rolesJson: {
      type: DataTypes.JSON,
      allowNull: false,
      defaultValue: {},
      field: 'roles_json',
    },
    lastLoginAt: {
      type: DataTypes.DATE,
      allowNull: true,
      field: 'last_login_at',
    },
  },
  {
    tableName: 'users',
    underscored: true,
    indexes: [
      {
        unique: true,
      },
      {
        fields: ['default_district_id'],
      },
    ],
  },
);

const District = sequelize.define(
  'District',
  {
    id: {
      type: DataTypes.UUID,
      defaultValue: DataTypes.UUIDV4,
      primaryKey: true,
    },
    cleverDistrictId: {
      type: DataTypes.STRING,
      allowNull: false,
      unique: true,
      field: 'clever_district_id',
    },
    name: {
      type: DataTypes.STRING,
      allowNull: false,
    },
    metadata: {
      type: DataTypes.JSONB || DataTypes.JSON,
      allowNull: true,
    },
  },
  {
    tableName: 'districts',
    underscored: true,
  },
);

const DistrictUser = sequelize.define(
  'DistrictUser',
  {
    id: {
      type: DataTypes.UUID,
      defaultValue: DataTypes.UUIDV4,
      primaryKey: true,
    },
    persona: {
      type: DataTypes.STRING,
      allowNull: false,
    },
    permissionsOverride: {
      type: DataTypes.JSONB || DataTypes.JSON,
      allowNull: true,
      field: 'permissions_override',
    },
    assignedAt: {
      type: DataTypes.DATE,
      allowNull: false,
      defaultValue: Sequelize.fn('NOW'),
      field: 'assigned_at',
    },
    revokedAt: {
      type: DataTypes.DATE,
      allowNull: true,
      field: 'revoked_at',
    },
  },
  {
    tableName: 'district_users',
    underscored: true,
    indexes: [
      {
        unique: true,
        fields: ['user_id', 'district_id', 'persona'],
      },
    ],
  },
);

User.belongsToMany(District, { through: DistrictUser, foreignKey: 'user_id', otherKey: 'district_id' });
District.belongsToMany(User, { through: DistrictUser, foreignKey: 'district_id', otherKey: 'user_id' });

DistrictUser.belongsTo(User, { foreignKey: 'user_id' });
DistrictUser.belongsTo(District, { foreignKey: 'district_id' });

User.hasMany(DistrictUser, { foreignKey: 'user_id' });
District.hasMany(DistrictUser, { foreignKey: 'district_id' });

db.sequelize = sequelize;
db.Sequelize = Sequelize;
db.User = User;
db.District = District;
db.DistrictUser = DistrictUser;

async function sync(options = {}) {
  await sequelize.sync(options);
}

db.sync = sync;

module.exports = db;