/** What a visitor reads on the card of an event. The focus, Escape and the text size are in e2e/event.spec.ts. */
import { act, fireEvent, render, screen, within } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';

import type { TimelineEvent } from '@cv-assistant/contract/payloads.ts';

import { observeSizes } from 'src/utils/observeSizes';

import Event from '.';

vi.mock('src/utils/observeSizes');

const EVENT: TimelineEvent = {
  end: '2021-03-01T00:00:00.000Z',
  id: 'job',
  start: '2020-01-01T00:00:00.000Z',
  text: 'Built **robots**.\n\nThey [count](https://acme.test/screws) screws.',
  title: 'Acme Robotics',
};
const FOUR_CAPTURES = ['/1.png', '/2.png', '/3.png', '/4.png'];

describe('Event', () => {
  it('should say when it took place, and how long it lasted', () => {
    render(<Event event={EVENT} />);

    expect(screen.getByText('Jan 2020 – Mar 2021 · 1 year and 3 months')).toBeDefined();
  });

  it('should say that it was studies', () => {
    render(<Event event={{ ...EVENT, kind: 'study' }} />);

    expect(screen.getByText('Jan 2020 – Mar 2021 · 1 year and 3 months · studies')).toBeDefined();
  });

  it('should show the words of its text without their formatting', () => {
    const { container } = render(<Event event={EVENT} />);

    expect(screen.getByText('Built robots. They count screws.')).toBeDefined();
    expect(container.querySelector('a, strong')).toBeNull();
  });

  it('should show the short version of its text when it has one', () => {
    render(<Event event={{ ...EVENT, summarizedText: 'Robots.' }} />);

    expect(screen.getByText('Robots.')).toBeDefined();
  });

  it('should name the site of the project by its host', () => {
    render(<Event event={{ ...EVENT, projectLink: 'https://www.acme.test/robots?from=cv' }} />);

    const link = screen.getByRole('link', { name: 'acme.test (new tab)' });
    expect(link.getAttribute('href')).toBe('https://www.acme.test/robots?from=cv');
  });

  it('should leave out the site when its address is not a URL', () => {
    render(<Event event={{ ...EVENT, projectLink: 'soon' }} />);

    expect(screen.queryByRole('link')).toBeNull();
  });

  it('should name its skills', () => {
    const skills = [
      { id: 'react', name: 'React' },
      { id: 'rust', name: 'Rust' },
    ];

    render(<Event event={{ ...EVENT, skills }} />);

    expect(screen.getByText('React · Rust')).toBeDefined();
  });

  it('should show its screenshots when there are up to three', () => {
    render(<Event event={{ ...EVENT, captures: ['/1.png', '/2.png', '/3.png'] }} />);

    expect(screen.getAllByRole('button').map(({ ariaLabel }) => ariaLabel)).toStrictEqual([
      'Enlarge screenshot 1 of 3',
      'Enlarge screenshot 2 of 3',
      'Enlarge screenshot 3 of 3',
    ]);
  });

  it('should count on the third thumbnail the screenshots that it leaves out', () => {
    render(<Event event={{ ...EVENT, captures: FOUR_CAPTURES }} />);

    expect(screen.getByRole('button', { name: 'See the 4 screenshots' }).textContent).toBe('+2');
  });

  it('should say so in the thumbnail when a screenshot does not load', () => {
    const { container } = render(<Event event={{ ...EVENT, captures: ['/1.png'] }} />);

    fireEvent.error(container.querySelector('img') ?? container);

    expect(screen.getByRole('button').textContent).toBe('The picture could not be loaded.');
  });

  it('should offer to read more when its text is cut', () => {
    vi.spyOn(Element.prototype, 'clientHeight', 'get').mockReturnValue(110);
    vi.spyOn(Element.prototype, 'scrollHeight', 'get').mockReturnValue(200);

    render(<Event event={EVENT} />);

    expect(screen.getByRole('button', { name: 'Read more: Acme Robotics' })).toBeDefined();
  });

  it('should offer to read more once the page gets too narrow for its text', () => {
    render(<Event event={EVENT} />);
    vi.spyOn(Element.prototype, 'clientHeight', 'get').mockReturnValue(110);
    vi.spyOn(Element.prototype, 'scrollHeight', 'get').mockReturnValue(200);

    act(() => vi.mocked(observeSizes).mock.lastCall?.[1]());

    expect(screen.getByRole('button', { name: 'Read more: Acme Robotics' })).toBeDefined();
  });

  it('should open its dialog when the card is pressed', () => {
    render(<Event event={{ ...EVENT, captures: FOUR_CAPTURES }} />);

    fireEvent.click(screen.getByRole('heading', { name: 'Acme Robotics' }));

    expect(screen.getByRole('dialog', { name: 'Acme Robotics' })).toBeDefined();
  });

  it('should open nothing when the card already says everything', () => {
    render(<Event event={EVENT} />);

    fireEvent.click(screen.getByRole('heading', { name: 'Acme Robotics' }));

    expect(screen.queryByRole('dialog')).toBeNull();
  });

  it('should open nothing while the visitor selects its text', () => {
    render(<Event event={{ ...EVENT, captures: FOUR_CAPTURES }} />);
    const title = screen.getByRole('heading', { name: 'Acme Robotics' });
    document.getSelection()?.selectAllChildren(title);

    fireEvent.click(title);

    expect(screen.queryByRole('dialog')).toBeNull();
  });

  it('should open its dialog when the last thumbnail is pressed', () => {
    render(<Event event={{ ...EVENT, captures: FOUR_CAPTURES }} />);

    fireEvent.click(screen.getByRole('button', { name: 'See the 4 screenshots' }));

    expect(screen.getByRole('dialog', { name: 'Acme Robotics' })).toBeDefined();
  });

  it('should open the viewer on the screenshot that is pressed', () => {
    render(<Event event={{ ...EVENT, captures: FOUR_CAPTURES }} />);

    fireEvent.click(screen.getByRole('button', { name: 'Enlarge screenshot 2 of 4' }));

    expect(within(screen.getByRole('dialog', { name: 'Acme Robotics, screenshots' })).getByText('2/4')).toBeDefined();
  });

  it('should not open its dialog when a picture is pressed in the viewer', () => {
    render(<Event event={{ ...EVENT, captures: FOUR_CAPTURES }} />);
    fireEvent.click(screen.getByRole('button', { name: 'Enlarge screenshot 2 of 4' }));

    fireEvent.click(within(screen.getByRole('dialog')).getByRole('img'));

    expect(screen.queryByRole('dialog', { name: 'Acme Robotics' })).toBeNull();
  });
});
