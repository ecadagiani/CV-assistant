import { act, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import i18n from 'src/i18n';

import MessageTime from './MessageTime';

describe('MessageTime', () => {
  beforeEach(() => {
    vi.useFakeTimers({ now: new Date(2026, 11, 10, 23, 58) });
  });
  afterEach(() => {
    vi.useRealTimers();
    vi.unstubAllEnvs();
  });

  it('should give the time alone when the message is from today', () => {
    render(<MessageTime date={new Date(2026, 11, 10, 9, 5)} />);

    expect(screen.getByText('9:05 AM')).toBeDefined();
  });

  it.each([
    { language: 'en', text: 'Dec 9 at 9:05 AM' },
    { language: 'fr', text: '9 déc. à 09:05' },
  ])('should be "$text" when the message is from the day before (page in $language)', async ({ language, text }) => {
    await act(() => i18n.changeLanguage(language));

    render(<MessageTime date={new Date(2026, 11, 9, 9, 5)} />);

    expect(screen.getByText(text)).toBeDefined();
  });

  it('should add the day when the page stays open past midnight', () => {
    render(<MessageTime date={new Date(2026, 11, 10, 9, 5)} />);

    act(() => {
      vi.advanceTimersByTime(3 * 60_000);
    });

    expect(screen.getByText('Dec 10 at 9:05 AM')).toBeDefined();
  });

  it('should tell the days apart in the time zone of the visitor', () => {
    vi.stubEnv('TZ', 'America/Los_Angeles');
    vi.setSystemTime('2026-12-10T08:30Z'); // 0:30 there

    render(<MessageTime date={new Date('2026-12-10T07:30Z')} />);

    expect(screen.getByText('Dec 9 at 11:30 PM')).toBeDefined();
  });
});
