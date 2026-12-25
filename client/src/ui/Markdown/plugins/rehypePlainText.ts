import { frenchSpacing } from 'src/utils/frenchSpacing';

import type { HtmlNode } from './htmlNode';

const toText = ({ children = [], value = '' }: HtmlNode): string => value + children.map(toText).join('');

/** Keeps the words of a text, without any element around them. */
export const rehypePlainText =
  () =>
  (tree: HtmlNode): void => {
    tree.children = [{ type: 'text', value: frenchSpacing(toText(tree)) }];
  };
