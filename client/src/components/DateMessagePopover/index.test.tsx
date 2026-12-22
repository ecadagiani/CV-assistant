import { act, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import i18n from '../../i18n/index.ts';
import DateMessagePopover from './index.tsx';

describe('DateMessagePopover', () => {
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
    ['yesterday', NOON, '2026-12-09T09:05+01:00', '09/12 09:05', '12/9, 9:05 AM'],
    [
      'two minutes ago, before midnight',
      '2026-12-10T00:01+01:00',
      '2026-12-09T23:59+01:00',
      '09/12 23:59',
      '12/9, 11:59 PM',
    ],
    ['five days ago', NOON, '2026-12-05T09:05+01:00', '05/12 09:05', '12/5, 9:05 AM'],
    [
      'the last day of the previous month',
      '2026-12-01T12:00+01:00',
      '2026-11-30T09:05+01:00',
      '30/11 09:05',
      '11/30, 9:05 AM',
    ],
    ['the same day of another month', NOON, '2026-11-10T09:05+01:00', '10/11 09:05', '11/10, 9:05 AM'],
    ['the same day of another year', NOON, '2025-12-10T09:05+01:00', '10/12/2025 09:05', '12/10/2025, 9:05 AM'],
  ])('dates a message of %s, in French and in English', async (_when, now, date, french, english) => {
    vi.useFakeTimers({ now: new Date(now), toFake: ['Date'] });
    await i18n.changeLanguage('fr');
    render(<DateMessagePopover date={new Date(date)} />);
    expect(screen.getByText(french)).toBeDefined();

    await act(() => i18n.changeLanguage('en'));
    expect(screen.getByText(english)).toBeDefined();
  });

  it('takes the days in the time zone of the visitor', () => {
    // two instants of 10 December in Paris and in UTC, of 9 then 10 December in Los Angeles
    vi.stubEnv('TZ', 'America/Los_Angeles');
    vi.useFakeTimers({ now: new Date('2026-12-10T09:30+01:00'), toFake: ['Date'] });
    render(<DateMessagePopover date={new Date('2026-12-10T08:30+01:00')} />);

    expect(screen.getByText('12/9, 11:30 PM')).toBeDefined();
  });
});
