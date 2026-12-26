import { render } from '@testing-library/react';
import { describe, expect, it } from 'vitest';

import type { AnswerMessage } from 'src/store/exchanges';

import { storedLlmText, storedText } from '../../../test/helpers/textMessages';
import Announcement from './Announcement';

const SENT = { date: new Date('2026-12-07T10:00:00.000Z'), id: 'answer', isOwn: false };

describe('Announcement', () => {
  it.each<{ answer: AnswerMessage; said: string }>([
    { answer: storedText('answer', 'The **harbor** is open.'), said: 'The harbor is open.' },
    { answer: storedLlmText('answer', 'It closes at _six_.'), said: 'It closes at six.' },
    {
      answer: {
        ...SENT,
        content: { picture: '/boat.png', pictureAlt: 'A boat', text: 'The boats are blue.' },
        type: 'TEXT_WITH_IMAGE',
      },
      said: 'The boats are blue.',
    },
    { answer: { ...SENT, content: { alt: 'A boat', src: '/boat.png' }, type: 'IMAGE' }, said: 'Picture: A boat' },
    {
      answer: { ...SENT, content: { fileType: 'pdf', name: 'tides.pdf', url: '/tides.pdf' }, type: 'FILE' },
      said: 'File: tides.pdf',
    },
    {
      answer: { ...SENT, content: { id: 'pilot', start: '2024-01-01', text: '', title: 'Pilot' }, type: 'EVENT' },
      said: 'Pilot',
    },
    { answer: { ...SENT, content: [], type: 'SKILLS' }, said: 'Skills' },
    {
      answer: {
        ...SENT,
        content: {
          events: [
            { id: 'sailor', start: '2020-01-01', text: '', title: 'Sailor' },
            { id: 'pilot', start: '2024-01-01', text: '', title: 'Pilot' },
          ],
        },
        type: 'TIMELINE',
      },
      said: 'Career, 2 steps',
    },
    { answer: { ...SENT, type: 'UNREADABLE' }, said: 'This message cannot be displayed.' },
  ])('should say "$said" when the type of the answer is $answer.type', ({ answer, said }) => {
    const { container } = render(<Announcement answer={answer} />);

    expect(container.textContent).toBe(said);
  });

  it('should read the words of a link, not its address, when the text has one', () => {
    const answer = storedText(
      'answer',
      'See :intent-link[the boats]{input="Boats"} on [the map](https://example.test).',
    );

    const { container } = render(<Announcement answer={answer} />);

    expect(container.textContent).toBe('See the boats on the map.');
  });

  it('should read a tag as a text when the LLM writes one', () => {
    const answer = storedLlmText('answer', 'Write `<hr>`, <b> & "co".');

    const { container } = render(<Announcement answer={answer} />);

    expect(container.textContent).toBe('Write <hr>, <b> & "co".');
  });
});
