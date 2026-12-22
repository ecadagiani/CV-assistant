/** The pictures of the conversation that load after the chat has scrolled. */
import { fireEvent, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { end, layout, LIST_ID, message, moveTo, show, stubLayout, wheelTo } from '../../test/helpers/scrolledList.ts';
import { QUESTION, streamAnswer } from '../../test/helpers/streamedAnswer.tsx';

const loadPicture = () => fireEvent.load(screen.getByRole('img'));

beforeEach(stubLayout);

afterEach(() => {
  vi.restoreAllMocks();
});

describe('useCreateContextChatScroll, when a picture loads', () => {
  it('scrolls to the end that the picture pushed away', () => {
    streamAnswer();
    layout.contentHeight = 2500;

    loadPicture();

    expect(layout.chatScrolls).toStrictEqual([{ behavior: 'auto', top: 2500 }]);
  });

  it('leaves a visitor who scrolled up where they read', () => {
    streamAnswer();
    wheelTo(end() - 60);
    layout.contentHeight = 2500;

    loadPicture();

    expect(layout.chatScrolls).toStrictEqual([]);
  });

  it('leaves a visitor who starts to scroll up when an icon that moves nothing loads', () => {
    streamAnswer();
    fireEvent.wheel(screen.getByTestId(LIST_ID));
    loadPicture();
    moveTo(end() - 60);

    show([QUESTION, message('answer', 'Alex built robots')], 2024);

    expect(layout.chatScrolls).toStrictEqual([]);
  });
});
