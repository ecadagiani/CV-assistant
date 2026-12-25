import { describe, expect, it, vi } from 'vitest';

import { AdminApiError, adminFetch } from 'src/services/api';
import { documentSchema } from 'src/services/schemas';

import { saveDocument, toFormErrors } from './saveDocument';

vi.mock('src/services/api', { spy: true });

describe('saveDocument', () => {
  it('should create a document when it has no id yet', async () => {
    vi.mocked(adminFetch).mockResolvedValue({ _id: '64b7f0' });

    await expect(saveDocument('bans', { value: '10.0.0.1' })).resolves.toBe('64b7f0');

    expect(adminFetch).toHaveBeenCalledExactlyOnceWith('/bans', documentSchema, {
      body: { value: '10.0.0.1' },
      method: 'POST',
    });
  });

  it('should send the changes of a stored document', async () => {
    vi.mocked(adminFetch).mockResolvedValue({ _id: '64b7f0' });

    await expect(saveDocument('bans', { reason: 'Spam' }, '64b7f0')).resolves.toBe('64b7f0');

    expect(adminFetch).toHaveBeenCalledExactlyOnceWith('/bans/64b7f0', documentSchema, {
      body: { reason: 'Spam' },
      method: 'PATCH',
    });
  });

  it('should not call the API when nothing changed', async () => {
    await expect(saveDocument('bans', {}, '64b7f0')).resolves.toBe('64b7f0');

    expect(adminFetch).not.toHaveBeenCalled();
  });
});

describe('toFormErrors', () => {
  it('should give a field what the API refused in it', () => {
    const error = new AdminApiError(400, 'Validation failed', { fields: { value: 'Already banned' } });

    expect(toFormErrors(error, [{ input: 'text', label: 'Value', name: 'value' }])).toStrictEqual({
      fields: { value: 'Already banned' },
      messages: ['Validation failed'],
    });
  });

  it('should give the whole form what the API refused in a part that has no field', () => {
    const error = new AdminApiError(400, 'Validation failed', { fields: { 'responses.0.response': 'Required' } });

    expect(toFormErrors(error, [{ input: 'json', label: 'Responses', name: 'responses' }])).toStrictEqual({
      fields: {},
      messages: ['Validation failed', 'responses.0.response: Required'],
    });
  });
});
