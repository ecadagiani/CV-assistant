import { describe, expect, it } from 'vitest';

import type { ResponseTemplate } from '../../../resourceShapes.ts';

import { RESPONSE_TYPE } from '../../../constants.ts';
import { getTemplateLayout, isLayoutTemplate } from './index.ts';

describe('getTemplateLayout', () => {
  it.each<[ResponseTemplate, string, object]>([
    [{ type: RESPONSE_TYPE.FILE }, 'cv', {}],
    [{ type: RESPONSE_TYPE.IMAGE }, 'photo', {}],
    [{ type: RESPONSE_TYPE.SKILLS }, 'skills', {}],
    [{ categories: ['reward'], type: RESPONSE_TYPE.TIMELINE }, 'timeline', { categories: ['reward'] }],
  ])('gives the layout of %j', (template, name, parameters) => {
    if (!isLayoutTemplate(template)) throw new TypeError('Not a layout');

    expect(getTemplateLayout(template)).toMatchObject({ layout: { name }, parameters });
  });
});

describe('isLayoutTemplate', () => {
  it.each<[ResponseTemplate]>([
    [{ handler: 'JOKE_IMAGE' }],
    [{ type: RESPONSE_TYPE.RESTART }],
    [{ content: { translations: ['summary'] }, type: RESPONSE_TYPE.TEXT_RESPONSE }],
  ])('refuses %j', (template) => {
    expect(isLayoutTemplate(template)).toBe(false);
  });
});
