import type { HtmlNode } from './htmlNode';

const TITLES = new Set(['h1', 'h2', 'h3', 'h4', 'h5', 'h6']);
/** The question is the h2 above the answer. */
const FIRST_LEVEL = 3;
const LAST_LEVEL = 6;

const findTitles = (node: HtmlNode): HtmlNode[] =>
  TITLES.has(node.tagName ?? '') ? [node] : (node.children ?? []).flatMap(findTitles);

/**
 * Gives the titles of an answer their level on the page: the highest one that the text uses comes right under the
 * question, the next one under it, without a gap. `data-depth` keeps the number of `#`, which sets the size of the title.
 */
export const rehypeTitles =
  () =>
  (tree: HtmlNode): void => {
    const titles = findTitles(tree);
    const ranks = [...new Set(titles.map(({ tagName }) => tagName))].sort();
    for (const title of titles) {
      const level = Math.min(FIRST_LEVEL + ranks.indexOf(title.tagName), LAST_LEVEL);
      title.properties = { ...title.properties, dataDepth: title.tagName?.slice(1) ?? '' };
      title.tagName = `h${level}`;
    }
  };
