import { fireEvent, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';

import { INPUT_TYPE } from 'src/constants';
import { currentInputState } from 'src/store/input';

import WayDown from '.';
import { renderWithStore, setStoreValue } from '../../../../test/helpers/store';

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

    setStoreValue(currentInputState, { data: {}, type: INPUT_TYPE.CONTACT_SIMPLE });

    expect(screen.queryByRole('button')).toBeNull();
  });
});
