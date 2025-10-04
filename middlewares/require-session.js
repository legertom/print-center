'use strict';

/**
 * Ensures the request has an authenticated session user.
 *
 * @returns {import('express').RequestHandler}
 */
function requireSession() {
  return (req, res, next) => {
    if (req.session && req.session.user) {
      return next();
    }

    res.status(401).json({ error: 'Authentication required' });
  };
}

module.exports = {
  requireSession,
};