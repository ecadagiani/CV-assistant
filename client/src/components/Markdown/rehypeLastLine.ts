import type { HtmlNode } from './htmlNode';

/** The elements that hold the last line of a text in one of their children, or are this line. */
const BLOCKS = new Set(['blockquote', 'code', 'h1', 'h2', 'h3', 'h4', 'h5', 'h6', 'hr', 'li', 'ol', 'p', 'pre', 'ul']);

const isBlank = ({ type, value }: HtmlNode) => type === 'text' && !value?.trim();

function findLastLine(node: HtmlNode): HtmlNode {
  const last = node.children?.findLast((child) => !isBlank(child));
  // a `code` is a block in a `pre` alone
  const isBlock = !!last && BLOCKS.has(last.tagName ?? '') && (last.tagName !== 'code' || node.tagName === 'pre');
  return isBlock ? findLastLine(last) : node;
}

/**
 * Rehype plugin that marks the element of the last line of a text, for the styles to say that more comes. Not with an
 * element at its end: when it leaves for the next line, Safari scrolls the text of a visitor who is reading it.
 */
export const rehypeLastLine =
  () =>
  (tree: HtmlNode): void => {
    const line = findLastLine(tree);
    line.properties = { ...line.properties, dataLastLine: 'true' };
    // the lines of code end with a line break, which would send the cell to a line of its own
    const code = line.tagName === 'code' ? line.children?.at(-1) : undefined;
    if (code?.value) code.value = code.value.replace(/\n$/, '');
  };
