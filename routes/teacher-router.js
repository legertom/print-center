'use strict';

const express = require('express');
const { requireSession } = require('../middlewares/require-session');
const { requirePersona } = require('../middlewares/require-persona');

/**
 * Router exposing teacher-facing endpoints for request management.
 *
 * @param {object} options
 * @param {import('../services/request-service').RequestService} options.requestService
 * @returns {import('express').Router}
 */
function createTeacherRouter({ requestService }) {
  if (!requestService) {
    throw new Error('createTeacherRouter requires a requestService instance');
  }

  const router = express.Router();

  router.use(requireSession());
  router.use(requirePersona('teacher'));

  router.get('/requests', async (req, res, next) => {
    try {
      const teacherId = req.session.user.userId;
      const data = await requestService.listTeacherRequests({ teacherId });
      res.json({ data });
    } catch (error) {
      next(error);
    }
  });

  router.get('/requests/:requestId', async (req, res, next) => {
    try {
      const teacherId = req.session.user.userId;
      const requestId = req.params.requestId;
      const data = await requestService.getTeacherRequest({ teacherId, requestId });
      res.json({ data });
    } catch (error) {
      next(error);
    }
  });

  router.post('/requests', async (req, res, next) => {
    try {
      const teacherId = req.session.user.userId;
      const payload = req.body;
      const data = await requestService.createRequestDraft({ teacherId, payload });
      res.status(202).json({ data });
    } catch (error) {
      next(error);
    }
  });

  router.post('/requests/:requestId/cancel', async (req, res, next) => {
    try {
      const teacherId = req.session.user.userId;
      const requestId = req.params.requestId;
      const data = await requestService.cancelRequest({ teacherId, requestId });
      res.json({ data });
    } catch (error) {
      next(error);
    }
  });

  return router;
}

module.exports = {
  createTeacherRouter,
};