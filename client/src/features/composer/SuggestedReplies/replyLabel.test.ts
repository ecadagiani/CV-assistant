import { describe, expect, it } from 'vitest';

import { getReplyLabelKey } from './replyLabel';

describe('getReplyLabelKey', () => {
  it.each([
    { label: 'Other topics', payload: 'all_possibilities' },
    { label: 'Write to Eden', payload: 'contact_simple' },
    { label: 'Degrees', payload: 'degree' },
    { label: 'Experience', payload: 'experience' },
    { label: 'Resume as PDF', payload: 'pdf_cv' },
    { label: 'Rates', payload: 'pricing' },
    { label: 'Awards', payload: 'rewards' },
    { label: 'Skills', payload: 'skills' },
    { label: 'Social networks', payload: 'social_links' },
    { label: 'Summary', payload: 'summary' },
  ])('should say "$label" when the payload is "$payload"', ({ label, payload }) => {
    expect(getReplyLabelKey(payload)).toBe(label);
  });

  it.each(['boats', undefined])('should have no short label when the payload is %s', (payload) => {
    expect(getReplyLabelKey(payload)).toBeUndefined();
  });
});
