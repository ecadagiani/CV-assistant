import { fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { TIMELINE_MESSAGE } from '../../../test/helpers/timelinePayloads.ts';
import Timeline from './index.tsx';

describe('Timeline', () => {
  // the timeline reads the clock for its ongoing events: a fixed day keeps the tests away from a month change
  beforeEach(() => {
    vi.useFakeTimers({ now: new Date(2026, 11, 10), toFake: ['Date'] });
  });
  afterEach(() => {
    vi.useRealTimers();
  });

  it('draws an ongoing event as a bar that fades out, dated from its start', () => {
    const { container } = render(<Timeline timelineData={TIMELINE_MESSAGE.content} />);

    expect(screen.getByText('Since June 2024')).toBeDefined();
    // the ongoing mission is the only bar with a fade
    expect(container.querySelectorAll('linearGradient')).toHaveLength(1);
    const fade = container.querySelector('linearGradient');
    expect(fade).not.toBeNull();
    expect(container.querySelector(`line[stroke="url(#${fade?.id ?? ''})"]`)).not.toBeNull();
  });

  it('dates an ongoing event from its start in its modal too', () => {
    const mission = TIMELINE_MESSAGE.content.events.filter((event) => event.id === 'globex_mission');
    render(<Timeline timelineData={{ events: mission.map((event) => ({ ...event, withEventDetail: true })) }} />);

    fireEvent.click(screen.getByRole('button', { name: /read more/i }));

    expect(screen.getAllByText('Since June 2024')).toHaveLength(2);
  });

  it('fades an ongoing bar whose months are skipped right under the current month', () => {
    const mission = {
      id: 'long_mission',
      ongoing: true,
      start: '2020-01-15T12:00:00.000Z',
      text: 'Text',
      timelinePosition: 0,
      title: 'Long mission',
    };
    const { container } = render(
      <Timeline timelineData={{ events: [mission], params: { skipKeepEndMonth: false } }} />,
    );

    // the bar is opaque from the second stop on: at offset 0, it would not fade at all
    const [, opaque] = container.querySelectorAll('linearGradient stop');
    expect(Number(opaque?.getAttribute('offset'))).toBeGreaterThan(0);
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
