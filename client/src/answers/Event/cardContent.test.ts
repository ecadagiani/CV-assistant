/** A space inside a name, and the one before a dot, do not break: `\u00A0`. */
import { describe, expect, it } from 'vitest';

import type { TimelineEvent } from '@cv-assistant/contract/payloads.ts';

import { getCardSkills, hasMoreThanCard, splitSkills } from './cardContent';

const EVENT: TimelineEvent = { id: 'job', start: '2020-01-01T00:00:00.000Z', text: 'Built robots.', title: 'Job' };
const SIX_SKILLS = [
  { id: '1', name: 'CSS' },
  { id: '2', name: 'Go' },
  { id: '3', name: 'React Native' },
  { id: '4', name: 'Rust' },
  { id: '5', name: 'SQL' },
  { id: '6', name: 'Vue' },
];

describe('getCardSkills', () => {
  it('should name them all when there are six', () => {
    expect(getCardSkills({ ...EVENT, skills: SIX_SKILLS })).toBe(
      'CSS\u00A0· Go\u00A0· React\u00A0Native\u00A0· Rust\u00A0· SQL\u00A0· Vue',
    );
  });

  it('should name five of them, and count the others, when there are more than six', () => {
    expect(getCardSkills({ ...EVENT, skills: [...SIX_SKILLS, { id: '7', name: 'Zig' }] })).toBe(
      'CSS\u00A0· Go\u00A0· React\u00A0Native\u00A0· Rust\u00A0· SQL\u00A0· +2',
    );
  });

  it('should be empty when the event has no skill', () => {
    expect(getCardSkills(EVENT)).toBe('');
  });
});

describe('splitSkills', () => {
  const SKILLS = [
    { id: 'react', name: 'React', usageRatio: 0.7 },
    { id: 'rust', name: 'Rust', text: 'The motors.' },
    { id: 'vue', name: 'Vue' },
    { id: 'react-native', name: 'React Native' },
  ];

  it('should detail the skills that have a share or a text, and name the others', () => {
    expect(splitSkills({ ...EVENT, skills: SKILLS })).toStrictEqual({
      detailed: [
        { id: 'react', name: 'React', usageRatio: 0.7 },
        { id: 'rust', name: 'Rust', text: 'The motors.' },
      ],
      otherNames: 'Vue\u00A0· React\u00A0Native',
    });
  });

  it('should name them all when the event keeps their details for itself', () => {
    expect(splitSkills({ ...EVENT, skills: SKILLS, withSkillsDetails: false })).toStrictEqual({
      detailed: [],
      otherNames: 'React\u00A0· Rust\u00A0· Vue\u00A0· React\u00A0Native',
    });
  });
});

describe('hasMoreThanCard', () => {
  it.each([
    { event: { captures: ['/1.png', '/2.png', '/3.png', '/4.png'] }, more: 'a fourth screenshot' },
    { event: { skills: [...SIX_SKILLS, { id: '7', name: 'Zig' }] }, more: 'a seventh skill' },
    { event: { skills: [{ id: 'react', name: 'React', usageRatio: 0.7 }] }, more: 'the share of a skill' },
    { event: { skills: [{ id: 'rust', name: 'Rust', text: 'The motors.' }] }, more: 'the text of a skill' },
    { event: { summarizedText: 'Robots.' }, more: 'a longer text' },
  ])('should be true when the dialog has $more', ({ event }) => {
    expect(hasMoreThanCard({ ...EVENT, ...event }, { isCompact: false })).toBe(true);
  });

  it('should be false when the card shows everything', () => {
    const event = {
      ...EVENT,
      captures: ['/1.png', '/2.png', '/3.png'],
      projectLink: 'https://acme.test',
      skills: SIX_SKILLS,
    };

    expect(hasMoreThanCard(event, { isCompact: false })).toBe(false);
  });

  it('should be false when the event keeps its details for itself', () => {
    const skills = [{ id: 'react', name: 'React', usageRatio: 0.7 }];

    expect(
      hasMoreThanCard({ ...EVENT, skills, summarizedText: 'Robots.', withEventDetail: false }, { isCompact: false }),
    ).toBe(false);
  });

  it.each([
    { event: { captures: ['/1.png'] }, more: 'a screenshot' },
    { event: { projectLink: 'https://acme.test' }, more: 'a site' },
  ])('should be true when a compact card leaves out $more', ({ event }) => {
    expect(hasMoreThanCard({ ...EVENT, ...event }, { isCompact: true })).toBe(true);
  });
});
