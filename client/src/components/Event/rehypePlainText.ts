import { frenchSpacing } from 'src/utils/frenchSpacing';

/** What this plugin reads and writes in a node of the HTML tree. */
type HtmlNode = { children?: HtmlNode[]; type: string; value?: string };

const toText = ({ children = [], value = '' }: HtmlNode): string => value + children.map(toText).join('');

/** Rehype plugin which keeps the words of a text and drops its layout: a card cuts it after a few lines. */
export const rehypePlainText = () => (tree: HtmlNode) => {
  tree.children = [{ type: 'text', value: frenchSpacing(toText(tree)) }];
};
