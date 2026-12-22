/** The layouts on the fixtures: what each one shows for its parameters, and what the LLM reads of them. */
import _ from 'lodash';
import { beforeAll, describe, expect, it } from 'vitest';

import type { ChatResponse } from '../types.ts';

import { INPUT_TYPE, RESPONSE_TYPE } from '../../../constants.ts';
import initI18n from '../../../infra/i18n/index.ts';
import { companyExperience } from './companyExperience/index.ts';
import { contactForm } from './contactForm/index.ts';
import { cv } from './cv/index.ts';
import { joke } from './joke/index.ts';
import { photo } from './photo/index.ts';
import { LAYOUTS } from './registry.ts';
import { skills } from './skills/index.ts';
import { timeline } from './timeline/index.ts';

beforeAll(async () => {
  await initI18n();
});

/** The ids of the events that a timeline shows. */
function eventIdsOf([response]: ChatResponse[]): string[] {
  if (response?.type !== RESPONSE_TYPE.TIMELINE) throw new TypeError('Not a timeline');
  return response.content.events.map(({ id }) => id);
}

describe('LAYOUTS', () => {
  it('gives each layout a name of its own', () => {
    expect(_.uniqBy(LAYOUTS, 'name')).toHaveLength(LAYOUTS.length);
  });

  it('shows each layout under its marker in the history', () => {
    expect(skills.marker({})).toBe('<skills_tree/>');
    expect(cv.marker({})).toBe('<cv_pdf/>');
    expect(photo.marker({})).toBe('<photo/>');
    expect(contactForm.marker({})).toBe('<contact_form/>');
    expect(joke.marker({ joke: 'placeholder_joke' })).toBe('<joke(placeholder_joke)/>');
    expect(companyExperience.marker({ company: 'acme_robotics' })).toBe('<company_experience(acme_robotics)/>');
  });
});

describe('timeline', () => {
  it.each([
    [{}, ['initech_degree', 'acme_robotics_job', 'hackathon_award', 'globex_mission']],
    [{ categories: [], events: [] }, ['initech_degree', 'acme_robotics_job', 'hackathon_award', 'globex_mission']],
    [{ categories: ['freelance'] }, ['hackathon_award', 'globex_mission']],
    [{ events: ['globex_mission', 'initech_degree'] }, ['initech_degree', 'globex_mission']],
    [{ categories: ['reward'], events: ['initech_degree'] }, ['initech_degree', 'hackathon_award']],
  ])('shows the events of the categories and those named by %j', (parameters, expected) => {
    expect(eventIdsOf(timeline.build(parameters, 'en'))).toStrictEqual(expected);
  });

  it('refuses an event or a category that the timeline does not hold', () => {
    expect(timeline.parameters.safeParse({ events: ['not_an_event'] }).success).toBe(false);
    expect(timeline.parameters.safeParse({ categories: ['not_a_category'] }).success).toBe(false);
  });

  it('names in its marker what it shows', () => {
    expect(timeline.marker({})).toBe('<timeline_all/>');
    expect(timeline.marker({ categories: ['reward'], events: ['globex_mission'] })).toBe(
      '<timeline(reward, globex_mission)/>',
    );
  });
});

describe('companyExperience', () => {
  it('shows the cards of the company, translated', () => {
    expect(companyExperience.build({ company: 'acme_robotics' }, 'fr')).toMatchObject([
      { content: { id: 'acme_robotics_job' }, noScroll: true, type: RESPONSE_TYPE.EVENT },
    ]);
  });

  it('offers only the companies that have a card', () => {
    expect(companyExperience.parameters.shape.company.options).toStrictEqual(['acme_robotics']);
  });
});

describe('contactForm', () => {
  it('opens its form and adds no response', () => {
    expect(contactForm.build({}, 'en')).toStrictEqual([]);
    expect(contactForm.input?.()).toMatchObject({ type: INPUT_TYPE.CONTACT_SIMPLE });
  });
});

describe('joke', () => {
  it('shows the image alone, without the text that goes before it', () => {
    expect(joke.build({ joke: 'placeholder_joke' }, 'en')).toMatchObject([
      { content: { id: 'placeholder_joke' }, noScroll: true, type: RESPONSE_TYPE.IMAGE },
    ]);
  });
});
