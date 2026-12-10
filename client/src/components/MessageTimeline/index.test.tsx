import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';

import { TIMELINE_MESSAGE } from '../../../test/helpers/timelinePayloads.ts';
import Timeline from './index.tsx';

describe('Timeline', () => {
  it('draws an ongoing event as a bar that fades out, dated from its start', () => {
    const { container } = render(<Timeline timelineData={TIMELINE_MESSAGE.content} />);

    expect(screen.getByText('Since June 2024')).toBeDefined();
    // the ongoing mission is the only bar with a fade
    expect(container.querySelectorAll('linearGradient')).toHaveLength(1);
    const fade = container.querySelector('linearGradient');
    expect(fade).not.toBeNull();
    expect(container.querySelector(`line[stroke="url(#${fade?.id ?? ''})"]`)).not.toBeNull();
  });

  it('keeps an event without end that is not ongoing as a point, with no duration', () => {
    const award = TIMELINE_MESSAGE.content.events.filter((event) => event.id === 'hackathon_award');
    const { container } = render(<Timeline timelineData={{ events: award }} />);

    expect(screen.getByText('Prix de hackathon')).toBeDefined();
    expect(container.querySelectorAll('line[stroke-width="var(--event_line_thickness)"]')).toHaveLength(0);
    expect(screen.queryByText(/since|month|year/i)).toBeNull();
  });

  it('draws an ongoing event that starts this month or later as a point, dated in words', () => {
    const now = new Date();
    const monthText = (date: Date) => date.toLocaleString('en', { month: 'long', year: 'numeric' });
    const nextYear = new Date(now.getFullYear() + 1, now.getMonth());
    const event = (id: string, start: Date) => ({
      id,
      ongoing: true,
      start: start.toISOString(),
      text: 'Text',
      timelinePosition: 0,
      title: id,
    });
    const { container } = render(
      <Timeline timelineData={{ events: [event('this_month', now), event('next_year', nextYear)] }} />,
    );

    expect(screen.getByText(`Since ${monthText(now)}`)).toBeDefined();
    expect(screen.getByText(`From ${monthText(nextYear)}`)).toBeDefined();
    expect(container.querySelectorAll('line[stroke-width="var(--event_line_thickness)"]')).toHaveLength(0);
  });
});
