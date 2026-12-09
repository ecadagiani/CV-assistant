import { fireEvent, screen, waitFor } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { getDescriptor } from 'src/resources';

import { renderWithTheme } from '../../../test/renderWithTheme.tsx';
import ResourceForm from './index.tsx';

const ID = '64b7f0c2a1b2c3d4e5f60718';
const STORED_BAN = { _id: ID, active: true, reason: 'Spam', type: 'IP', value: '1.2.3.4' };
const STORED_SETTING = { _id: ID, key: 'SAMPLE_LIMIT' };

/** A fetch that answers each call with the next response of the list. */
function answers(...responses: [number, unknown][]) {
  const fetchMock = vi.fn<(url: string, init?: RequestInit) => Promise<Response>>(() => {
    const [status, body] = responses.shift() ?? [500, { error: 'no more answers' }];
    return Promise.resolve(new Response(JSON.stringify(body), { status }));
  });
  vi.stubGlobal('fetch', fetchMock);
  return fetchMock;
}

const bans = getDescriptor('bans');
const settings = getDescriptor('settings');

afterEach(() => {
  vi.unstubAllGlobals();
  window.location.hash = '';
});

describe('ResourceForm', () => {
  it('stops the submit under each empty required field, without calling the API', () => {
    const fetchMock = answers();
    renderWithTheme(<ResourceForm descriptor={bans} />);

    fireEvent.change(screen.getByRole('textbox', { name: /^Reason/ }), { target: { value: '   ' } });
    fireEvent.click(screen.getByRole('button', { name: 'Create' }));

    // type, value, and a reason of blanks only
    expect(screen.getAllByText('Required')).toHaveLength(3);
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('shows each field error of a 400 under its field, and the others above the form', async () => {
    const fetchMock = answers([
      400,
      { error: 'Validation failed', fields: { other: 'Unknown field', value: 'Already banned' } },
    ]);
    renderWithTheme(<ResourceForm descriptor={bans} />);

    fireEvent.click(screen.getByRole('combobox', { name: /^Type/ }));
    // the label of the type is shown, its value is sent
    expect(screen.getAllByRole('option').map((option) => option.textContent)).toStrictEqual([
      'Country',
      'IP address',
      'IP regex',
    ]);
    fireEvent.click(await screen.findByRole('option', { name: 'Country' }));
    fireEvent.change(screen.getByRole('textbox', { name: /^Value/ }), { target: { value: 'XX' } });
    fireEvent.change(screen.getByRole('textbox', { name: /^Reason/ }), { target: { value: 'Spam' } });
    fireEvent.click(screen.getByRole('button', { name: 'Create' }));

    expect(await screen.findByText('Already banned')).toBeDefined();
    expect(screen.getByText('Validation failed')).toBeDefined();
    expect(screen.getByText('other: Unknown field')).toBeDefined();
    expect(fetchMock.mock.calls[0]?.[0]).toBe('/api/admin/bans');
    // the switch starts on, as the model defaults it
    expect(JSON.parse(fetchMock.mock.calls[0]?.[1]?.body as string)).toStrictEqual({
      active: true,
      reason: 'Spam',
      type: 'COUNTRY',
      value: 'XX',
    });
  });

  it('PATCHes only the changed fields, then shows the document, with the query of the list it came from', async () => {
    const fetchMock = answers([200, STORED_BAN], [200, { ...STORED_BAN, reason: 'Abuse' }]);
    renderWithTheme(<ResourceForm descriptor={bans} id={ID} listQuery={new URLSearchParams('filters.type=IP')} />);

    expect(await screen.findByRole('heading', { name: 'Edit IP address 1.2.3.4' })).toBeDefined();
    expect(screen.getByRole('link', { name: '← IP address 1.2.3.4' }).getAttribute('href')).toBe(
      `#/bans/${ID}?filters.type=IP`,
    );
    fireEvent.change(screen.getByDisplayValue('Spam'), { target: { value: 'Abuse' } });
    fireEvent.click(screen.getByRole('button', { name: 'Save' }));

    await waitFor(() => {
      expect(window.location.hash).toBe(`#/bans/${ID}?filters.type=IP`);
    });
    expect(fetchMock.mock.calls[1]?.[0]).toBe(`/api/admin/bans/${ID}`);
    expect(fetchMock.mock.calls[1]?.[1]).toMatchObject({ body: '{"reason":"Abuse"}', method: 'PATCH' });
  });

  it('sends the value of a setting with the type it reads as', async () => {
    const fetchMock = answers([200, { ...STORED_SETTING, value: { max: 3 } }], [200, { ...STORED_SETTING, value: 12 }]);
    renderWithTheme(<ResourceForm descriptor={settings} id={ID} />);

    fireEvent.change(await screen.findByLabelText(/^Value/), { target: { value: '12' } });
    fireEvent.click(screen.getByRole('button', { name: 'Save' }));

    await waitFor(() => {
      expect(fetchMock.mock.calls[1]?.[1]).toMatchObject({ body: '{"value":12}', method: 'PATCH' });
    });
  });
});
