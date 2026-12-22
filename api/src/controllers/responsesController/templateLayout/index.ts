import type { z } from 'zod';

import type { ResponseTemplate } from '../../../resourceShapes.ts';
import type { DisplayedLayout } from '../layouts/types.ts';

import { RESPONSE_TYPE } from '../../../constants.ts';
import { cv } from '../layouts/cv/index.ts';
import { photo } from '../layouts/photo/index.ts';
import { skills } from '../layouts/skills/index.ts';
import { timeline } from '../layouts/timeline/index.ts';

const LAYOUT_TYPES = [RESPONSE_TYPE.FILE, RESPONSE_TYPE.IMAGE, RESPONSE_TYPE.SKILLS, RESPONSE_TYPE.TIMELINE] as const;

/** A template of a prepared answer that shows a layout. */
export type LayoutTemplate = Extract<ResponseTemplate, { type: (typeof LAYOUT_TYPES)[number] }>;

export function isLayoutTemplate(template: ResponseTemplate): template is LayoutTemplate {
  return 'type' in template && LAYOUT_TYPES.some((type) => type === template.type);
}

/** The layout that a template of a prepared answer shows, with its parameters. */
export function getTemplateLayout(template: LayoutTemplate): DisplayedLayout {
  switch (template.type) {
    case RESPONSE_TYPE.FILE:
      return { layout: cv, parameters: {} };
    case RESPONSE_TYPE.IMAGE:
      return { layout: photo, parameters: {} };
    case RESPONSE_TYPE.SKILLS:
      return { layout: skills, parameters: {} };
    case RESPONSE_TYPE.TIMELINE:
      return {
        layout: timeline,
        parameters: { categories: template.categories } satisfies z.output<typeof timeline.parameters>,
      };
  }
}
