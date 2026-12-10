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

  it('dates an ongoing event from its start, without an end', () => {
    render(<MessageEvent event={{ ...EVENT, ongoing: true, start: '2025-01-01' }} />);

    expect(screen.getByText('Since January 2025')).toBeDefined();
    expect(screen.queryByText(new Date('2025-01-01').toLocaleDateString())).toBeNull();
  });

  it('details the skills of the event when asked to', () => {
    render(<MessageEvent event={{ ...EVENT, skills: [SKILL], withSkillsDetails: true }} />);

    expect(screen.getByText('Daily use.')).toBeDefined();
  });

  it('leaves a skill without usage ratio out of the usage bar', () => {
    const skillWithoutRatio = { icon: SKILL.icon, id: SKILL.id, name: SKILL.name, text: SKILL.text };
    const { container } = render(
      <MessageEvent event={{ ...EVENT, skills: [skillWithoutRatio], withSkillsDetails: true }} />,
    );

    expect(screen.getByText('Daily use.')).toBeDefined();
    expect(container.querySelectorAll('[data-tooltip-id^="timeline_event_modal_skillbar_tooltip"]')).toHaveLength(0);
  });

  it('shows no skill detail for an event without skills', () => {
    const description = render(<MessageEvent event={EVENT} />).container.textContent;
    const { container } = render(<MessageEvent event={{ ...EVENT, withSkillsDetails: true }} />);

    expect(container.textContent).toBe(description);
    expect(container.querySelectorAll('ul')).toHaveLength(0);
  });
});
