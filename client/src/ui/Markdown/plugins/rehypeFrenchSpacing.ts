import { frenchSpacing } from 'src/utils/frenchSpacing';

import type { HtmlNode } from './htmlNode';

function space(node: HtmlNode): void {
  if (node.type === 'text') node.value = frenchSpacing(node.value ?? '');
  // code stays as it is written
  if (node.tagName !== 'code') node.children?.forEach(space);
}

/** Gives a text the no-break spaces of French typography. */
export const rehypeFrenchSpacing = () => space;
