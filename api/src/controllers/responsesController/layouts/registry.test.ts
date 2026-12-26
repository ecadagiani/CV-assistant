import { describe, expect, it } from 'vitest';

import type { Layout } from './types.ts';

import { companyExperience } from './companyExperience.ts';
import { contactForm } from './contactForm.ts';
import { cv } from './cv.ts';
import { joke } from './joke.ts';
import { photo } from './photo.ts';
import { LAYOUTS } from './registry.ts';
import { skills } from './skills.ts';

describe('LAYOUTS', () => {
  it('should keep the names that the database stores', () => {
    const names = LAYOUTS.map(({ name }) => name);

    expect(names).toStrictEqual(['timeline', 'company_experience', 'skills', 'cv', 'photo', 'contact_form', 'joke']);
  });

  it.each<[string, Layout, object]>([
    ['<skills_tree/>', skills, {}],
    ['<cv_pdf/>', cv, {}],
    ['<photo/>', photo, {}],
    ['<contact_form/>', contactForm, {}],
    ['<joke(placeholder_joke)/>', joke, { joke: 'placeholder_joke' }],
    ['<company_experience(acme_robotics)/>', companyExperience, { company: 'acme_robotics' }],
  ])('should leave %s in the history of the LLM', (marker, layout, parameters) => {
    expect(layout.marker({ ...parameters })).toBe(marker);
  });
});
