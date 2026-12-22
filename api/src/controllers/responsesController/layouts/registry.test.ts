import _ from 'lodash';
import { describe, expect, it } from 'vitest';

import { companyExperience } from './companyExperience/index.ts';
import { contactForm } from './contactForm/index.ts';
import { cv } from './cv/index.ts';
import { joke } from './joke/index.ts';
import { photo } from './photo/index.ts';
import { LAYOUTS } from './registry.ts';
import { skills } from './skills/index.ts';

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
