import { screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';

import { renderWithStore, setStoreValue } from '../../../test/helpers/store.tsx';
import { socketStatusState, startStatusState } from '../../store/connection.ts';
import Notices from './index.tsx';

describe('Notices', () => {
  it('says that the chat is disconnected, for as long as it is', () => {
    renderWithStore(<Notices />);
    const notice = screen.getByRole('status');
    expect(notice.textContent).toBe('');

    setStoreValue(startStatusState, 'answered');
    setStoreValue(socketStatusState, 'down');
    expect(notice.textContent).not.toBe('');

    setStoreValue(socketStatusState, 'up');
    expect(notice.textContent).toBe('');

    setStoreValue(startStatusState, 'failed');
    expect(notice.textContent).not.toBe('');
  });
});
