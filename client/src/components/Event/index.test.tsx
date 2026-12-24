/** What the browser does by itself, the focus, Escape and a press outside, is in e2e/event.spec.ts. */
import { fireEvent, render, screen, within } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import type { EventSkill, TimelineEvent } from '@cv-assistant/contract/payloads.ts';

import { resize, stubResizeObserver } from '../../../test/helpers/resizeObserver.ts';
import Event from './index.tsx';

const EVENT: TimelineEvent = {
  end: '2021-03-01T00:00:00.000Z',
  id: 'event',
  start: '2020-01-01T00:00:00.000Z',
  text: 'Built **robots**.\n\nThey [count](https://acme.test/screws) screws.',
  timelinePosition: 0,
  title: 'Acme Robotics',
};
const READ_MORE = 'Read more: Acme Robotics';

const skill = (name: string, rest: Partial<EventSkill> = {}): EventSkill => ({ id: name, name, ...rest });
const captures = (count: number) => Array.from({ length: count }, (_, index) => `/capture-${index + 1}.png`);

const readMore = () => screen.queryByRole('button', { name: READ_MORE });

/** Opens the detail of the event with its button. */
function openDetail(event: Partial<TimelineEvent>) {
  render(<Event event={{ ...EVENT, ...event }} />);
  fireEvent.click(screen.getByRole('button', { name: READ_MORE }));
  return within(screen.getByRole('dialog', { name: 'Acme Robotics' }));
}

/** Gives the text of the card more lines than it shows. */
function cutTexts() {
  vi.spyOn(Element.prototype, 'scrollHeight', 'get').mockReturnValue(200);
  vi.spyOn(Element.prototype, 'clientHeight', 'get').mockReturnValue(110);
}

beforeEach(stubResizeObserver);

describe('the card of an event', () => {
  it('shows its dates, its title and the words of its text, without their layout', () => {
    render(<Event event={EVENT} />);

    expect(screen.getByText('Jan 2020 – Mar 2021 · 1 year and 3 months')).toBeDefined();
    expect(screen.getByRole('heading', { name: 'Acme Robotics' })).toBeDefined();
    expect(screen.getByText(/^Built robots\.\s+They count screws\.$/).tagName).toBe('P');
    expect(screen.queryByRole('link')).toBeNull();
  });

  it('says in words that it was studies', () => {
    render(<Event event={{ ...EVENT, kind: 'study' }} />);
    expect(screen.getByText('Jan 2020 – Mar 2021 · 1 year and 3 months · studies')).toBeDefined();
  });

  it('shows the short version of the text when there is one, and the whole text in the detail', () => {
    const detail = openDetail({ summarizedText: 'Robots.' });

    expect(screen.getByText('Robots.')).toBeDefined();
    expect(detail.getByText('robots').tagName).toBe('STRONG');
  });

  it('keeps the French marks of its text with their word', () => {
    render(<Event event={{ ...EVENT, text: 'Des **robots** : beaux !' }} />);
    expect(screen.getByText('Des robots\u00A0: beaux\u00A0!', { normalizer: String })).toBeDefined();
  });

  it('names the site of the project, which opens in another tab', () => {
    render(<Event event={{ ...EVENT, projectLink: 'https://www.acme.test/robots?from=cv' }} />);
    const link = screen.getByRole('link', { name: 'acme.test (new tab)' });

    expect(link.getAttribute('href')).toBe('https://www.acme.test/robots?from=cv');
    expect(link.getAttribute('target')).toBe('_blank');
    // the text for the screen readers alone stays in it
    expect(getComputedStyle(link).position).toBe('relative');
  });

  it('leaves out a site that has no address', () => {
    render(<Event event={{ ...EVENT, projectLink: 'soon' }} />);
    expect(screen.queryByRole('link')).toBeNull();
  });

  it('names up to six skills, else five and how many are left', () => {
    const names = ['A', 'B', 'C', 'D', 'E', 'F', 'React Native'];
    const { rerender } = render(<Event event={{ ...EVENT, skills: names.slice(0, 6).map((name) => skill(name)) }} />);
    expect(screen.getByText('A\u00A0· B\u00A0· C\u00A0· D\u00A0· E\u00A0· F', { normalizer: String })).toBeDefined();

    rerender(<Event event={{ ...EVENT, skills: names.map((name) => skill(name)) }} />);
    expect(screen.getByText('A\u00A0· B\u00A0· C\u00A0· D\u00A0· E\u00A0· +2', { normalizer: String })).toBeDefined();
  });

  it('shows up to three captures, and says on the third one how many are left', () => {
    const { rerender } = render(<Event event={{ ...EVENT, captures: captures(3) }} />);
    expect(screen.getAllByRole('button', { name: /^Enlarge capture \d of 3$/ })).toHaveLength(3);
    expect(readMore()).toBeNull();

    rerender(<Event event={{ ...EVENT, captures: captures(9) }} />);
    expect(screen.getAllByRole('button', { name: /^Enlarge capture \d of 9$/ })).toHaveLength(2);
    expect(screen.getByRole('button', { name: 'See the 9 captures' }).textContent).toBe('+7');
  });

  it('says which capture did not load, in its button', () => {
    const { container } = render(<Event event={{ ...EVENT, captures: captures(9) }} />);
    for (const image of container.querySelectorAll('img')) fireEvent.error(image);

    expect(container.querySelector('img')).toBeNull();
    expect(screen.getAllByRole('button', { name: /capture/ }).map(({ textContent }) => textContent)).toStrictEqual([
      'The picture could not be loaded.',
      'The picture could not be loaded.',
      '+7',
    ]);
  });
});

describe('the way to the detail of an event', () => {
  it('is not there when the card says everything', () => {
    const { container } = render(
      <Event event={{ ...EVENT, captures: captures(1), projectLink: 'https://acme.test', skills: [skill('React')] }} />,
    );
    expect(readMore()).toBeNull();

    fireEvent.click(container.querySelector('article') ?? container);
    expect(screen.queryByRole('dialog')).toBeNull();
  });

  it('is there from the start when the text is cut', () => {
    cutTexts();
    render(<Event event={{ ...EVENT, withEventDetail: false }} />);
    expect(readMore()).not.toBeNull();
  });

  it('comes when the page gets too narrow for the text', () => {
    render(<Event event={{ ...EVENT, withEventDetail: false }} />);
    expect(readMore()).toBeNull();

    cutTexts();
    resize({ height: 110 });
    expect(readMore()).not.toBeNull();
  });

  it.each([
    ['more captures', { captures: captures(4) }],
    ['more skills', { skills: ['A', 'B', 'C', 'D', 'E', 'F', 'G'].map((name) => skill(name)) }],
    ['the part of a skill', { skills: [skill('React', { usageRatio: 0.5 })] }],
    ['what a skill was used for', { skills: [skill('React', { text: 'The dashboard.' })] }],
  ])('is there when the detail holds %s', (_, event) => {
    render(<Event event={{ ...EVENT, ...event }} />);
    expect(readMore()).not.toBeNull();
  });

  it('is not there for the parts of the skills when the event has no detail to show', () => {
    const skills = [skill('React', { usageRatio: 0.5 })];
    const { rerender } = render(<Event event={{ ...EVENT, skills, withEventDetail: false }} />);
    expect(readMore()).toBeNull();

    rerender(<Event event={{ ...EVENT, skills, withSkillsDetails: false }} />);
    expect(readMore()).toBeNull();
  });

  it('is the whole card, but not while the visitor selects some of its text', () => {
    const { container } = render(<Event event={{ ...EVENT, captures: captures(4) }} />);
    const title = screen.getByRole('heading', { name: 'Acme Robotics' });

    document.getSelection()?.selectAllChildren(container);
    fireEvent.click(title);
    expect(screen.queryByRole('dialog')).toBeNull();

    document.getSelection()?.removeAllRanges();
    fireEvent.click(title);
    expect(screen.getByRole('dialog', { name: 'Acme Robotics' })).toBeDefined();
  });

  it('is the last capture, but not the others, nor a press inside the viewer that they open', () => {
    render(<Event event={{ ...EVENT, captures: captures(9) }} />);

    fireEvent.click(screen.getByRole('button', { name: 'Enlarge capture 2 of 9' }));
    const viewer = screen.getByRole('dialog', { name: 'Acme Robotics, captures' });
    expect(within(viewer).getByText('2/9')).toBeDefined();
    fireEvent.click(within(viewer).getByRole('img'));
    expect(screen.queryByRole('dialog', { name: 'Acme Robotics' })).toBeNull();

    fireEvent.click(screen.getByRole('button', { name: 'See the 9 captures' }));
    expect(screen.getByRole('dialog', { name: 'Acme Robotics' })).toBeDefined();
  });
});

describe('the detail of an event', () => {
  it('gives the date, the whole text and the site', () => {
    const detail = openDetail({ captures: captures(4), projectLink: 'https://acme.test' });

    expect(detail.getByText('Jan 2020 – Mar 2021 · 1 year and 3 months')).toBeDefined();
    expect(detail.getByRole('link', { name: 'count (new tab)' })).toBeDefined();
    expect(detail.getByRole('link', { name: 'acme.test (new tab)' })).toBeDefined();
  });

  it('gives the part of each skill in cells of 5 % and in digits, and its text on demand', () => {
    const detail = openDetail({
      skills: [skill('React', { text: 'The dashboard.', usageRatio: 0.7 }), skill('Rust', { usageRatio: 0.01 })],
    });
    const [react, rust] = detail.getAllByRole('listitem');

    expect(detail.getByRole('heading', { name: 'Share of the work' })).toBeDefined();
    expect(react?.querySelector('summary')?.textContent).toContain('70%');
    expect(react?.querySelectorAll('i')).toHaveLength(14);
    expect(react?.querySelector('details')?.open).toBe(false);
    expect(within(react ?? document.body).getByText('The dashboard.')).toBeDefined();
    // a small part is not nothing, and a skill without a text has nothing to unfold
    expect(rust?.querySelectorAll('i')).toHaveLength(1);
    expect(rust?.querySelector('details')).toBeNull();
  });

  it('names the other skills without cells', () => {
    const detail = openDetail({ skills: [skill('React', { usageRatio: 1 }), skill('Vue'), skill('Go')] });

    expect(detail.getAllByRole('listitem')).toHaveLength(1);
    expect(detail.getByText('Vue\u00A0· Go', { normalizer: String })).toBeDefined();
  });

  it('gives the names of the skills alone when their parts are not to be shown', () => {
    const detail = openDetail({
      captures: captures(4),
      skills: [skill('React', { text: 'The dashboard.', usageRatio: 1 })],
      withSkillsDetails: false,
    });

    expect(detail.queryByRole('heading', { name: 'Share of the work' })).toBeNull();
    expect(detail.queryByText('The dashboard.')).toBeNull();
    expect(detail.getByText('React')).toBeDefined();
  });

  it('shows all the captures, each of which opens the viewer', () => {
    const detail = openDetail({ captures: captures(9) });
    expect(detail.getAllByRole('button', { name: /^Enlarge capture/ })).toHaveLength(9);

    fireEvent.click(detail.getByRole('button', { name: 'Enlarge capture 9 of 9' }));
    expect(within(screen.getByRole('dialog', { name: 'Acme Robotics, captures' })).getByText('9/9')).toBeDefined();
  });

  it('has no title for what the event does not have', () => {
    const detail = openDetail({ summarizedText: 'Robots.' });
    expect(detail.getAllByRole('heading').map(({ textContent }) => textContent)).toStrictEqual(['Acme Robotics']);
  });
});
