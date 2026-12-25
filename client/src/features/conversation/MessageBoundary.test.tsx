import { render, screen } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { storedLlmText } from '../../../test/helpers/textMessages';
import MessageBoundary from './MessageBoundary';

const BrokenText = () => {
  throw new Error('This text cannot render');
};

beforeEach(() => {
  vi.spyOn(console, 'error').mockImplementation(() => undefined); // React reports the error
});

describe('MessageBoundary', () => {
  it('should show a sentence in place of the message when it fails to render', () => {
    render(
      <MessageBoundary message={storedLlmText('answer', 'The har')}>
        <BrokenText />
      </MessageBoundary>,
    );

    expect(screen.getByText('This message cannot be displayed.')).toBeDefined();
  });

  it('should show the message again when the next piece of its text renders', () => {
    const { container, rerender } = render(
      <MessageBoundary message={storedLlmText('answer', 'The har')}>
        <BrokenText />
      </MessageBoundary>,
    );

    rerender(<MessageBoundary message={storedLlmText('answer', 'The harbor')}>The harbor</MessageBoundary>);

    expect(container.textContent).toBe('The harbor');
  });

  it('should show the message again when its text, received a second time, renders', () => {
    const { container, rerender } = render(
      <MessageBoundary message={storedLlmText('answer', 'The harbor')}>
        <BrokenText />
      </MessageBoundary>,
    );

    rerender(<MessageBoundary message={storedLlmText('answer', 'The harbor')}>The harbor</MessageBoundary>);

    expect(container.textContent).toBe('The harbor');
  });
});
