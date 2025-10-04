'use strict';

const express = require('express');
const { requireSession } = require('../middlewares/require-session');
const { requirePersona } = require('../middlewares/require-persona');

/**
 * Router exposing staff-facing queue management endpoints.
 *
 * @param {object} options
 * @param {import('../services/request-service').RequestService} options.requestService
 * @returns {import('express').Router}
 */
function createStaffRouter({ requestService }) {
  if (!requestService) {
    throw new Error('createStaffRouter requires a requestService instance');
  }

  const router = express.Router();

  router.use(requireSession());
  router.use(requirePersona('staff', 'admin'));

  router.get('/queue', async (req, res, next) => {
    try {
      const districtId = req.session.user.districtId;
      const data = await requestService.listDistrictQueue({ districtId });
      res.json({ data });
    } catch (error) {
      next(error);
    }
  });

  router.post('/requests/:requestId/claim', async (req, res, next) => {
    try {
      const staffId = req.session.user.userId;
      const requestId = req.params.requestId;
      const data = await requestService.claimRequest({ requestId, staffId });
      res.json({ data });
    } catch (error) {
      next(error);
    }
  });

  router.post('/requests/:requestId/status', async (req, res, next) => {
    try {
      const staffId = req.session.user.userId;
      const requestId = req.params.requestId;
      const { fromStatus, toStatus, note } = req.body;
      const data = await requestService.transitionRequestStatus({
        requestId,
        actorId: staffId,
        fromStatus,
        toStatus,
        note,
      });
      res.json({ data });
    } catch (error) {
      next(error);
    }
  });

  router.post('/requests/:requestId/delivery', async (req, res, next) => {
    try {
      const staffId = req.session.user.userId;
      const requestId = req.params.requestId;
      const delivery = req.body;
      const data = await requestService.updateDeliveryDetails({
        requestId,
        actorId: staffId,
        delivery,
      });
      res.json({ data });
    } catch (error) {
      next(error);
    }
  });

  return router;
}

module.exports = {
  createStaffRouter,
};