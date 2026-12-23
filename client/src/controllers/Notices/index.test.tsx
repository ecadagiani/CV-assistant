import { screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';

import { renderWithStore, setStoreValue } from '../../../test/helpers/store.tsx';
import { connectionPhaseState } from '../../store/connection.ts';
import Notices from './index.tsx';

describe('Notices', () => {
  it('says that the chat is disconnected, for as long as it is', () => {
    renderWithStore(<Notices />);
    const notice = screen.getByRole('status');
    expect(notice.textContent).toBe('');

    setStoreValue(connectionPhaseState, 'lost');
    expect(notice.textContent).not.toBe('');

    setStoreValue(connectionPhaseState, 'open');
    expect(notice.textContent).toBe('');

    setStoreValue(connectionPhaseState, 'failed');
    expect(notice.textContent).not.toBe('');
  });
});
