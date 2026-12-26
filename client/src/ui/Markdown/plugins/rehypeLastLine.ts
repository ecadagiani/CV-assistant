import type { HtmlNode } from './htmlNode';

/** The elements that are a line, or hold lines. */
const BLOCKS = new Set(['blockquote', 'code', 'h1', 'h2', 'h3', 'h4', 'h5', 'h6', 'hr', 'li', 'ol', 'p', 'pre', 'ul']);
const TABLE_PARTS = new Set(['table', 'tbody', 'td', 'th', 'thead', 'tr']);

const isTablePart = ({ tagName = '' }: HtmlNode) => TABLE_PARTS.has(tagName);

/** A row has all its cells from the start: those whose words are still to come are blank. */
const isBlank = (node: HtmlNode): boolean =>
  isTablePart(node) ? !!node.children?.every(isBlank) : node.type === 'text' && !node.value?.trim();

function findLastLine(node: HtmlNode): HtmlNode {
  const last = node.children?.findLast((child) => !isBlank(child));
  // `code` is a block only in a `pre`
  const isBlock = BLOCKS.has(last?.tagName ?? '') && (last?.tagName !== 'code' || node.tagName === 'pre');
  return last && (isBlock || isTablePart(last)) ? findLastLine(last) : node;
}

/**
 * Marks the element that holds the last line of a text: its style shows that more is coming. A mark, not an element at
 * the end of the line: when such an element wraps to the next line, Safari scrolls the text while it is being read.
 */
export const rehypeLastLine =
  () =>
  (tree: HtmlNode): void => {
    const line = findLastLine(tree);
    line.properties = { ...line.properties, dataLastLine: 'true' };
    // the line break at the end of a code block would put what the style adds on a line of its own
    const code = line.tagName === 'code' ? line.children?.at(-1) : undefined;
    if (code?.value) code.value = code.value.replace(/\n$/, '');
  };
