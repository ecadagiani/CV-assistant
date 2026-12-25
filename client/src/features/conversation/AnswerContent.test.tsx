import { render, screen } from '@testing-library/react';
import { Provider } from 'jotai';
import { describe, expect, it, vi } from 'vitest';

import type { AnswerMessage } from 'src/store/exchanges';

import AnswerContent from './AnswerContent';

const TALL_ANSWERS = {
  Event: vi.fn(() => <p>One step</p>),
  Skills: vi.fn(() => <p>The skills</p>),
  Timeline: vi.fn(() => <p>The career</p>),
};

const SENT = { date: new Date('2026-12-07T10:00:00.000Z'), id: 'answer', isOwn: false };

describe('AnswerContent', () => {
  it.each<{ answer: AnswerMessage; shown: string }>([
    { answer: { ...SENT, content: 'The harbor is open.', type: 'TEXT_RESPONSE' }, shown: 'The harbor is open.' },
    {
      answer: { ...SENT, content: { isVerified: false, text: 'It opens at six.' }, type: 'LLM_RESPONSE' },
      shown: 'It opens at six.',
    },
    {
      answer: {
        ...SENT,
        content: { picture: '/boat.png', pictureAlt: 'A boat', text: 'The boats are blue.' },
        type: 'TEXT_WITH_IMAGE',
      },
      shown: 'The boats are blue.',
    },
    {
      answer: { ...SENT, content: { fileType: 'pdf', name: 'tides.pdf', url: '/tides.pdf' }, type: 'FILE' },
      shown: 'tides.pdf',
    },
    {
      answer: { ...SENT, content: { id: 'pilot', start: '2024-01-01', text: '', title: 'Pilot' }, type: 'EVENT' },
      shown: 'One step',
    },
    { answer: { ...SENT, content: [], type: 'SKILLS' }, shown: 'The skills' },
    { answer: { ...SENT, content: { events: [] }, type: 'TIMELINE' }, shown: 'The career' },
    { answer: { ...SENT, type: 'UNREADABLE' }, shown: 'This message cannot be displayed.' },
  ])('should show "$shown" when the type of the answer is $answer.type', ({ answer, shown }) => {
    const { container } = render(
      <Provider>
        <AnswerContent isNote={false} message={answer} tallAnswers={TALL_ANSWERS} />
      </Provider>,
    );

    expect(container.textContent).toContain(shown);
  });

  it.each<AnswerMessage>([
    { ...SENT, content: { alt: 'A boat', src: '/boat.png' }, type: 'IMAGE' },
    {
      ...SENT,
      content: { picture: '/boat.png', pictureAlt: 'A boat', text: 'The boats are blue.' },
      type: 'TEXT_WITH_IMAGE',
    },
  ])('should show the picture when the type of the answer is $type', (answer) => {
    render(
      <Provider>
        <AnswerContent isNote={false} message={answer} tallAnswers={TALL_ANSWERS} />
      </Provider>,
    );

    expect(screen.getByRole('button', { name: 'A boat, enlarge' })).toBeDefined();
  });
});
