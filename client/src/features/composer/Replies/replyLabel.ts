import type { ParseKeys } from 'i18next';

import { PAYLOADS } from 'src/constants/payloads';

const LABELS: Partial<Record<string, ParseKeys>> = {
  [PAYLOADS.ALL_POSSIBILITIES]: 'Other topics',
  [PAYLOADS.CONTACT_SIMPLE]: 'Write to Eden',
  [PAYLOADS.DEGREE]: 'Degrees',
  [PAYLOADS.EXPERIENCE]: 'Experience',
  [PAYLOADS.PDF_CV]: 'Resume as PDF',
  [PAYLOADS.PRICING]: 'Rates',
  [PAYLOADS.REWARDS]: 'Awards',
  [PAYLOADS.SKILLS]: 'Skills',
  [PAYLOADS.SOCIAL_LINKS]: 'Social networks',
  [PAYLOADS.SUMMARY]: 'Summary',
};

/** The key of the short label of a reply, or undefined when the reply shows the text of the server. */
export const getReplyLabelKey = (payload = ''): ParseKeys | undefined => LABELS[payload];
