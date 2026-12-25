import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';

import NoticeButton from './NoticeButton';

const focusAfterPress = vi.hoisted(() => vi.fn());

vi.mock('src/chat/inputFocus', () => ({ useFocusAfterPress: () => focusAfterPress }));

describe('NoticeButton', () => {
  it('should give the focus its next place when the visitor presses it', () => {
    const onPress = vi.fn();
    render(<NoticeButton onPress={onPress}>Undo</NoticeButton>);

    fireEvent.click(screen.getByRole('button', { name: 'Undo' }));

    expect(focusAfterPress).toHaveBeenCalledExactlyOnceWith(onPress);
  });
});
