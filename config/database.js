const fs = require('fs');
const path = require('path');
const { Sequelize } = require('sequelize');

const DIALECT = process.env.DB_DIALECT || (process.env.DATABASE_URL ? 'postgres' : 'sqlite');
const LOGGING_ENABLED = process.env.DB_LOGGING === 'true';

function ensureDirectory(filepath) {
  const dir = path.dirname(filepath);
  if (!fs.existsSync(dir)) {
    fs.mkdirSync(dir, { recursive: true });
  }
}

function buildSqliteStoragePath() {
  const storagePath =
    process.env.SQLITE_STORAGE_PATH ||
    path.join(process.cwd(), '.data', DIALECT === 'sqlite' ? 'print-center.sqlite' : 'database.sqlite');
  ensureDirectory(storagePath);
  return storagePath;
}

const sequelize =
  DIALECT === 'postgres'
    ? new Sequelize(process.env.DATABASE_URL, {
        dialect: 'postgres',
        logging: LOGGING_ENABLED,
        dialectOptions: {
          ssl:
            process.env.DB_SSL === 'true'
              ? {
                  require: true,
                  rejectUnauthorized: process.env.DB_SSL_REJECT_UNAUTHORIZED !== 'false',
                }
              : undefined,
        },
      })
    : new Sequelize({
        dialect: 'sqlite',
        storage: buildSqliteStoragePath(),
        logging: LOGGING_ENABLED,
      });

module.exports = {
  sequelize,
  Sequelize,
};