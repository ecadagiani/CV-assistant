import { describe, expect, it, vi } from 'vitest';

import { getDateTimeText, getPastDayText, getTimeText } from './messageDate';

describe('getTimeText', () => {
  it.each([
    ['en', '2:32 PM'],
    ['fr', '14:32'],
  ])('should write the time as in %s', (language, expected) => {
    expect(getTimeText(language, new Date(2026, 11, 7, 14, 32))).toBe(expected);
  });

  it('should replace the narrow space that some browsers write', () => {
    vi.spyOn(Date.prototype, 'toLocaleTimeString').mockReturnValue('2:32\u202FPM');

    expect(getTimeText('en', new Date(2026, 11, 7, 14, 32))).toBe('2:32\u00A0PM');
  });
});

describe('getPastDayText', () => {
  it('should be null when the day is today', () => {
    expect(getPastDayText('en', new Date(2026, 11, 7, 14, 32), 'Mon Dec 07 2026')).toBeNull();
  });

  it('should give the day without its year when it is this one', () => {
    expect(getPastDayText('en', new Date(2026, 11, 7, 23, 59), 'Tue Dec 08 2026')).toBe('Dec 7');
  });

  it('should give the year too when it is another one', () => {
    expect(getPastDayText('en', new Date(2025, 11, 7), 'Mon Dec 07 2026')).toBe('Dec 7, 2025');
  });
});

describe('getDateTimeText', () => {
  it('should give the day in full, then the time', () => {
    expect(getDateTimeText('en', new Date(2026, 11, 7, 14, 32))).toBe('December 7, 2026, 2:32 PM');
  });
});
