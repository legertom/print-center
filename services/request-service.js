'use strict';

class RequestService {
  /**
   * @param {object} options
   * @param {import('../models')} options.models
   * @param {object} [options.logger]
   */
  constructor({ models, logger }) {
    if (!models) {
      throw new Error('RequestService requires Sequelize models');
    }

    this.models = models;
    this.logger = logger;
  }

  log(level, message, meta) {
    if (this.logger && typeof this.logger[level] === 'function') {
      this.logger[level](message, meta);
    } else if (level === 'error') {
      console.error(`[RequestService] ${message}`, meta || '');
    } else {
      console.log(`[RequestService] ${message}`, meta || '');
    }
  }

  /**
   * Placeholder listing of teacher requests until persistence is implemented.
   */
  async listTeacherRequests({ teacherId }) {
    this.log('info', 'Listing teacher requests (stub)', { teacherId });
    return [];
  }

  /**
   * Placeholder fetch for a single teacher request.
   */
  async getTeacherRequest({ teacherId, requestId }) {
    this.log('info', 'Fetching teacher request (stub)', { teacherId, requestId });

    return {
      id: requestId,
      teacherId,
      status: 'draft',
      title: 'Placeholder request',
      instructions: null,
      copies: 1,
      duplex: false,
      color: false,
      deliveryOption: 'pickup',
      message: 'Persistence not implemented yet',
    };
  }

  /**
   * Placeholder creation workflow.
   */
  async createRequestDraft({ teacherId, payload }) {
    this.log('warn', 'Create request draft invoked (not implemented)', { teacherId });

    return {
      teacherId,
      payload,
      status: 'accepted',
      message: 'Request creation pipeline is not implemented yet.',
    };
  }

  /**
   * Placeholder cancel workflow.
   */
  async cancelRequest({ teacherId, requestId }) {
    this.log('warn', 'Cancel request invoked (not implemented)', { teacherId, requestId });

    return {
      requestId,
      teacherId,
      status: 'cancelled',
      message: 'Cancellation will be enforced once persistence is added.',
    };
  }

  /**
   * Placeholder list for district queue.
   */
  async listDistrictQueue({ districtId }) {
    this.log('info', 'Listing district queue (stub)', { districtId });
    return [];
  }

  /**
   * Placeholder claim workflow.
   */
  async claimRequest({ requestId, staffId }) {
    this.log('warn', 'Claim request invoked (not implemented)', { requestId, staffId });

    return {
      requestId,
      staffId,
      status: 'queued',
      message: 'Claim workflow pending implementation.',
    };
  }

  /**
   * Placeholder status transition workflow.
   */
  async transitionRequestStatus({ requestId, actorId, fromStatus, toStatus, note }) {
    this.log('warn', 'Transition request status (stub)', {
      requestId,
      actorId,
      fromStatus,
      toStatus,
    });

    return {
      requestId,
      actorId,
      fromStatus,
      toStatus,
      note,
      message: 'Status transitions are not yet enforced.',
    };
  }

  /**
   * Placeholder delivery update workflow.
   */
  async updateDeliveryDetails({ requestId, actorId, delivery }) {
    this.log('warn', 'Update delivery details (stub)', {
      requestId,
      actorId,
      delivery,
    });

    return {
      requestId,
      actorId,
      delivery,
      message: 'Delivery updates will be persisted in a future iteration.',
    };
  }
}

function createRequestService(options) {
  return new RequestService(options);
}

module.exports = {
  RequestService,
  createRequestService,
};