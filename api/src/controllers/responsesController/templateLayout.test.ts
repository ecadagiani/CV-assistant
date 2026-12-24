import { describe, expect, it } from 'vitest';

import type { ResponseTemplate } from '../../resourceShapes.ts';
import type { LayoutTemplate } from './templateLayout.ts';

import { getTemplateLayout, isLayoutTemplate } from './templateLayout.ts';

describe('getTemplateLayout', () => {
  it.each<[string, LayoutTemplate, object]>([
    ['cv', { type: 'FILE' }, {}],
    ['skills', { type: 'SKILLS' }, {}],
    ['timeline', { categories: ['reward'], type: 'TIMELINE' }, { categories: ['reward'] }],
  ])('should show the layout "%s" for %j', (name, template, parameters) => {
    const displayed = getTemplateLayout(template);

    expect(displayed).toMatchObject({ layout: { name }, parameters });
  });
});

describe('isLayoutTemplate', () => {
  it.each<[boolean, ResponseTemplate]>([
    [true, { type: 'FILE' }],
    [true, { type: 'SKILLS' }],
    [true, { type: 'TIMELINE' }],
    [false, { type: 'RESTART' }],
    [false, { content: { translation: 'summary' }, type: 'TEXT_RESPONSE' }],
  ])('should give %s for %j', (expected, template) => {
    expect(isLayoutTemplate(template)).toBe(expected);
  });
});
