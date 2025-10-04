'use strict';

const session = require('express-session');
const SequelizeStore = require('connect-session-sequelize')(session.Store);

/**
 * Creates a configured Express session middleware backed by Sequelize.
 *
 * @param {object} options
 * @param {import('sequelize').Sequelize} options.sequelize
 * @param {string} options.secret
 * @param {string} [options.cookieName='pc.sid']
 * @param {number} [options.maxAgeMs=1000 * 60 * 60 * 8]
 * @param {boolean} [options.secureCookies=false]
 * @param {boolean} [options.trustProxy=false]
 * @returns {import('express').RequestHandler}
 */
function createSessionMiddleware({
  sequelize,
  secret,
  cookieName = 'pc.sid',
  maxAgeMs = 1000 * 60 * 60 * 8,
  secureCookies = false,
  trustProxy = false,
}) {
  if (!sequelize) {
    throw new Error('Session middleware requires sequelize instance');
  }

  if (!secret) {
    throw new Error('Session middleware requires a session secret');
  }

  const store = new SequelizeStore({
    db: sequelize,
    table: 'Session',
    expiration: maxAgeMs,
    checkExpirationInterval: 15 * 60 * 1000,
  });

  const middleware = session({
    name: cookieName,
    secret,
    resave: false,
    saveUninitialized: false,
    store,
    cookie: {
      httpOnly: true,
      secure: secureCookies,
      sameSite: secureCookies ? 'none' : 'lax',
      maxAge: maxAgeMs,
    },
  });

  middleware.store = store;

  return {
    middleware,
    initialize: async () => {
      if (typeof store.sync === 'function') {
        await store.sync();
      }
    },
    trustProxy,
  };
}

module.exports = {
  createSessionMiddleware,
};