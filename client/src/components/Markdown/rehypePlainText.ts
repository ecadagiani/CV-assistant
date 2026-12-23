import { frenchSpacing } from 'src/utils/frenchSpacing';

import type { HtmlNode } from './htmlNode';

const toText = ({ children = [], value = '' }: HtmlNode): string => value + children.map(toText).join('');

/** Rehype plugin that keeps the words of a text and drops its layout. */
export const rehypePlainText =
  () =>
  (tree: HtmlNode): void => {
    tree.children = [{ type: 'text', value: frenchSpacing(toText(tree)) }];
  };
