import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';

import MessageEvent from './index.tsx';

const EVENT = { id: 'event', start: '2020-01-15', text: 'Built robots.', timelinePosition: 0, title: 'Acme Robotics' };
const SKILL = { icon: '/javascript.png', id: 'javascript', name: 'JavaScript', text: 'Daily use.', usageRatio: 0.7 };

describe('MessageEvent', () => {
  it('shows the description of the event', () => {
    render(<MessageEvent event={EVENT} />);

    expect(screen.getByRole('heading', { name: 'Acme Robotics' })).toBeDefined();
    expect(screen.getByText('Built robots.')).toBeDefined();
  });

  it('details the skills of the event when asked to', () => {
    render(<MessageEvent event={{ ...EVENT, skills: [SKILL], withSkillsDetails: true }} />);

    expect(screen.getByText('Daily use.')).toBeDefined();
  });

  it('shows no skill detail for an event without skills', () => {
    const description = render(<MessageEvent event={EVENT} />).container.textContent;
    const { container } = render(<MessageEvent event={{ ...EVENT, withSkillsDetails: true }} />);

    expect(container.textContent).toBe(description);
    expect(container.querySelectorAll('ul')).toHaveLength(0);
  });
});
