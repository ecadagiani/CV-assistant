import { frenchSpacing } from 'src/utils/frenchSpacing';

import type { HtmlNode } from './htmlNode';

function space(node: HtmlNode): void {
  if (node.type === 'text') node.value = frenchSpacing(node.value ?? '');
  // code is shown as it is written
  if (node.tagName !== 'code') node.children?.forEach(space);
}

/** Rehype plugin that gives the texts of an answer the no-break spaces of the French typography. */
export const rehypeFrenchSpacing = () => space;
