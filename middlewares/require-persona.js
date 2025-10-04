'use strict';

/**
 * Middleware enforcing that the current session user has at least one of the required personas.
 *
 * @param {...string} requiredPersonas
 * @returns {import('express').RequestHandler}
 */
function requirePersona(...requiredPersonas) {
  const required = new Set(requiredPersonas.map((persona) => persona.toLowerCase()));

  if (required.size === 0) {
    throw new Error('requirePersona middleware requires at least one persona');
  }

  return (req, res, next) => {
    const personas = Array.isArray(req.session?.user?.personas) ? req.session.user.personas : [];

    const isAuthorized = personas.some((persona) => required.has(String(persona).toLowerCase()));

    if (!isAuthorized) {
      return res.status(403).json({ error: 'Forbidden - persona access required' });
    }

    return next();
  };
}

module.exports = {
  requirePersona,
};