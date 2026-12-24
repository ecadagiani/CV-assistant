import { act, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import i18n from '../../i18n/index.ts';
import MessageTime from './index.tsx';

describe('MessageTime', () => {
  beforeEach(() => {
    vi.stubEnv('TZ', 'Europe/Paris');
  });
  afterEach(() => {
    vi.useRealTimers();
    vi.unstubAllEnvs();
  });

  const NOON = '2026-12-10T12:00+01:00';

  it.each([
    ['today', NOON, '2026-12-10T09:05+01:00', '09:05', '9:05 AM'],
    ['today, just after midnight', NOON, '2026-12-10T00:01+01:00', '00:01', '12:01 AM'],
    ['yesterday', NOON, '2026-12-09T09:05+01:00', '9 déc. à 09:05', 'Dec 9 at 9:05 AM'],
    [
      'two minutes ago, before midnight',
      '2026-12-10T00:01+01:00',
      '2026-12-09T23:59+01:00',
      '9 déc. à 23:59',
      'Dec 9 at 11:59 PM',
    ],
    ['the same day of another month', NOON, '2026-11-10T09:05+01:00', '10 nov. à 09:05', 'Nov 10 at 9:05 AM'],
    ['the same day of another year', NOON, '2025-12-10T09:05+01:00', '10 déc. 2025 à 09:05', 'Dec 10, 2025 at 9:05 AM'],
  ])('dates a message of %s, in French and in English', async (_when, now, date, french, english) => {
    vi.useFakeTimers({ now: new Date(now), toFake: ['Date'] });
    await i18n.changeLanguage('fr');
    render(<MessageTime date={new Date(date)} />);
    expect(screen.getByText(french)).toBeDefined();

    await act(() => i18n.changeLanguage('en'));
    expect(screen.getByText(english)).toBeDefined();
  });

  it('adds its day to a message in a page that stays open overnight', () => {
    vi.useFakeTimers({ now: new Date('2026-12-10T23:58+01:00') });
    render(<MessageTime date={new Date('2026-12-10T09:05+01:00')} />);
    expect(screen.getByText('9:05 AM')).toBeDefined();

    act(() => {
      vi.advanceTimersByTime(3 * 60_000);
    });

    expect(screen.getByText('Dec 10 at 9:05 AM')).toBeDefined();
  });

  it('takes the days in the time zone of the visitor', () => {
    // two instants of 10 December in Paris and in UTC, of 9 then 10 December in Los Angeles
    vi.stubEnv('TZ', 'America/Los_Angeles');
    vi.useFakeTimers({ now: new Date('2026-12-10T09:30+01:00'), toFake: ['Date'] });
    render(<MessageTime date={new Date('2026-12-10T08:30+01:00')} />);

    expect(screen.getByText('Dec 9 at 11:30 PM')).toBeDefined();
  });
});
