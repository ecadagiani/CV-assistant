import type { ActionContext, ActionHandler, BulkActionResponse, RecordActionResponse } from 'adminjs';

import { NotFoundError, ValidationError } from 'adminjs';

/** Deletes one record: what a resource gives to the delete handlers below. */
type OnDelete = (recordId: string, context: ActionContext) => Promise<unknown>;

export const bulkDeleteAdminJSHandler =
  (onDelete: OnDelete): ActionHandler<BulkActionResponse> =>
  async (request, _response, context) => {
    const { h, records, resource } = context;

    if (!records?.length) {
      throw new NotFoundError('no records were selected.', 'Action#handler');
    }
    if (request.method === 'get') {
      const recordsInJSON = records.map((record) => record.toJSON(context.currentAdmin));
      return {
        records: recordsInJSON,
      };
    }
    // eslint-disable-next-line @typescript-eslint/no-unnecessary-condition -- AdminJS types only get and post
    if (request.method === 'post') {
      await Promise.all(records.map((record) => onDelete(record.id(), context)));
      return {
        notice: {
          message: records.length > 1 ? 'successfullyBulkDeleted_plural' : 'successfullyBulkDeleted',
          options: { count: records.length },
          resourceId: resource.id(),
          type: 'success',
        },
        records: records.map((record) => record.toJSON(context.currentAdmin)),
        redirectUrl: h.resourceUrl({ resourceId: resource._decorated?.id() ?? resource.id() }),
      };
    }
    throw new Error('method should be either "post" or "get"');
  };

export const deleteAdminJSHandler =
  (onDelete: OnDelete): ActionHandler<RecordActionResponse> =>
  async (request, _response, context) => {
    const { currentAdmin, h, record, resource } = context;

    if (!request.params.recordId || !record) {
      throw new NotFoundError(['You have to pass "recordId" to Delete Action'].join('\n'), 'Action#handler');
    }

    if (request.method === 'get') {
      return {
        record: record.toJSON(context.currentAdmin),
      };
    }

    try {
      await onDelete(request.params.recordId, context);
    } catch (error) {
      if (error instanceof ValidationError) {
        // eslint-disable-next-line @typescript-eslint/prefer-nullish-coalescing -- an empty message gets the default one
        const baseMessage = error.baseError?.message || 'thereWereValidationErrors';
        return {
          notice: {
            message: baseMessage,
            type: 'error',
          },
          record: record.toJSON(currentAdmin),
        };
      }
      throw error;
    }

    return {
      notice: {
        message: 'successfullyDeleted',
        type: 'success',
      },
      record: record.toJSON(currentAdmin),
      redirectUrl: h.resourceUrl({ resourceId: resource._decorated?.id() ?? resource.id() }),
    };
  };
