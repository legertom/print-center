'use strict';

const express = require('express');

/**
 * Creates the auth router responsible for Clever OAuth endpoints.
 *
 * @param {object} options
 * @param {import('../services/auth-service').AuthService} options.authService
 * @returns {import('express').Router}
 */
function createAuthRouter({ authService }) {
  if (!authService) {
    throw new Error('createAuthRouter requires an authService instance');
  }

  const router = express.Router();

  async function establishSession(req, sessionPayload) {
    if (!sessionPayload || !req.session) {
      return;
    }

    const regenerate =
      typeof req.session.regenerate === 'function'
        ? req.session.regenerate.bind(req.session)
        : null;

    if (regenerate) {
      await new Promise((resolve, reject) => {
        regenerate((err) => {
          if (err) {
            return reject(err);
          }
          req.session.user = sessionPayload;
          if (typeof req.session.save === 'function') {
            req.session.save((saveErr) => (saveErr ? reject(saveErr) : resolve()));
          } else {
            resolve();
          }
        });
      });
      return;
    }

    req.session.user = sessionPayload;
    if (typeof req.session.save === 'function') {
      await new Promise((resolve, reject) =>
        req.session.save((err) => (err ? reject(err) : resolve())),
      );
    }
  }

  router.get('/clever', (req, res, next) => {
    try {
      const state = typeof req.query.state === 'string' ? req.query.state : undefined;
      const authorizationUrl = authService.createAuthorizationUrl({ state });
      res.redirect(authorizationUrl);
    } catch (error) {
      next(error);
    }
  });

  router.get('/clever/callback', async (req, res, next) => {
    const { code } = req.query;

    if (!code) {
      return res.status(400).send('Invalid authorization code provided');
    }

    try {
      const { html, session } = await authService.handleCallback(code);
      await establishSession(req, session);
      res.send(html);
    } catch (error) {
      next(error);
    }
  });

  router.post('/logout', async (req, res, next) => {
    if (typeof authService.logout !== 'function') {
      return res.status(501).json({ error: 'Logout not implemented' });
    }

    try {
      await authService.logout(req, res);
      res.status(204).send();
    } catch (error) {
      next(error);
    }
  });

  return router;
}

module.exports = {
  createAuthRouter,
};