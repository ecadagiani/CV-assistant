import { render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';

import type { TimelineEvent } from '@cv-assistant/contract/payloads.ts';

import EventDialog from './EventDialog';

const EVENT: TimelineEvent = {
  id: 'job',
  start: '2020-01-01T00:00:00.000Z',
  summarizedText: 'Robots.',
  text: 'Built **robots**.',
  title: 'Acme Robotics',
};

describe('EventDialog', () => {
  it('should give the whole text of the event, with its formatting', () => {
    render(<EventDialog event={EVENT} onClose={vi.fn()} periodText="January 2020" />);

    expect(screen.getByText('robots').tagName).toBe('STRONG');
  });

  it('should have no other heading than its title when the event is only a text', () => {
    render(<EventDialog event={EVENT} onClose={vi.fn()} periodText="January 2020" />);

    expect(screen.getAllByRole('heading').map(({ textContent }) => textContent)).toStrictEqual(['Acme Robotics']);
  });

  it('should say when the event took place', () => {
    render(<EventDialog event={EVENT} onClose={vi.fn()} periodText="January 2020" />);

    expect(screen.getByText('January 2020')).toBeDefined();
  });

  it('should name the site of the project', () => {
    render(<EventDialog event={{ ...EVENT, projectLink: 'https://acme.test' }} onClose={vi.fn()} periodText="" />);

    expect(screen.getByRole('link', { name: 'acme.test (new tab)' })).toBeDefined();
  });

  it('should give the share of a skill in digits, and in cells of 5 %', () => {
    const skills = [{ id: 'react', name: 'React', usageRatio: 0.7 }];

    const { baseElement } = render(<EventDialog event={{ ...EVENT, skills }} onClose={vi.fn()} periodText="" />);

    expect(screen.getByRole('listitem').textContent).toBe('React 70%');
    expect(baseElement.querySelectorAll('i')).toHaveLength(14);
  });

  it('should give one cell to a skill whose share is under 5 %', () => {
    const skills = [{ id: 'rust', name: 'Rust', usageRatio: 0.01 }];

    const { baseElement } = render(<EventDialog event={{ ...EVENT, skills }} onClose={vi.fn()} periodText="" />);

    expect(baseElement.querySelectorAll('i')).toHaveLength(1);
  });

  it('should fold what a skill was used for', () => {
    const skills = [{ id: 'react', name: 'React', text: 'The dashboard.' }];

    render(<EventDialog event={{ ...EVENT, skills }} onClose={vi.fn()} periodText="" />);

    expect(screen.getByText('The dashboard.').closest('details')?.open).toBe(false);
  });

  it('should name the skills that have neither a share nor a text', () => {
    const skills = [
      { id: 'react', name: 'React', usageRatio: 1 },
      { id: 'vue', name: 'Vue' },
      { id: 'go', name: 'Go' },
    ];

    render(<EventDialog event={{ ...EVENT, skills }} onClose={vi.fn()} periodText="" />);

    expect(screen.getByText('Vue · Go')).toBeDefined();
  });

  it('should show all the screenshots', () => {
    const captures = ['/1.png', '/2.png', '/3.png', '/4.png'];

    render(<EventDialog event={{ ...EVENT, captures }} onClose={vi.fn()} periodText="" />);

    expect(screen.getAllByRole('button', { name: /^Enlarge screenshot \d of 4$/ })).toHaveLength(4);
  });
});
