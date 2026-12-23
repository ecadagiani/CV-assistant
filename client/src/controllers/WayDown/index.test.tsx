import { fireEvent, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';

import { renderWithStore, setStoreValue } from '../../../test/helpers/store.tsx';
import { INPUT_TYPE } from '../../constants/index.ts';
import { inputTypeState } from '../../store/input.ts';
import WayDown from './index.tsx';

describe('WayDown', () => {
  it('goes to the last answer', () => {
    const onPress = vi.fn();
    renderWithStore(<WayDown hasUnseenAnswer={false} onPress={onPress} />);

    fireEvent.click(screen.getByRole('button', { name: 'Latest answer' }));

    expect(onPress).toHaveBeenCalledOnce();
  });

  it('says that an answer came since', () => {
    renderWithStore(<WayDown hasUnseenAnswer onPress={() => undefined} />);

    expect(screen.getByRole('button', { name: 'New answer' })).toBeDefined();
  });

  it('leaves the page to the contact form', () => {
    renderWithStore(<WayDown hasUnseenAnswer onPress={() => undefined} />);

    setStoreValue(inputTypeState, { data: {}, type: INPUT_TYPE.CONTACT_SIMPLE });

    expect(screen.queryByRole('button')).toBeNull();
  });
});
