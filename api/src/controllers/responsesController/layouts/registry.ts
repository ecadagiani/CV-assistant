import type { Layout } from './types.ts';

import { companyExperience } from './companyExperience.ts';
import { contactForm } from './contactForm.ts';
import { cv } from './cv.ts';
import { joke } from './joke.ts';
import { photo } from './photo.ts';
import { skills } from './skills.ts';
import { timeline } from './timeline/index.ts';

/**
 * Every layout of the chat. To add one, declare it with defineLayout in a folder of its own, then list it here: the LLM
 * gets the tool that displays it.
 */
export const LAYOUTS: readonly Layout[] = [timeline, companyExperience, skills, cv, photo, contactForm, joke];
