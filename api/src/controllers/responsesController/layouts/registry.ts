import type { Layout } from './types.ts';

import { companyExperience } from './companyExperience/index.ts';
import { contactForm } from './contactForm/index.ts';
import { cv } from './cv/index.ts';
import { joke } from './joke/index.ts';
import { photo } from './photo/index.ts';
import { skills } from './skills/index.ts';
import { timeline } from './timeline/index.ts';

/**
 * Every layout of the chat. To add one, declare it with defineLayout in a folder of its own, then list it here: the LLM
 * gets the tool that displays it.
 */
export const LAYOUTS: readonly Layout[] = [timeline, companyExperience, skills, cv, photo, contactForm, joke];
