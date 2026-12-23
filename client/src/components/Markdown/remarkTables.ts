import { gfmTableFromMarkdown } from 'mdast-util-gfm-table';
import { gfmTable } from 'micromark-extension-gfm-table';

/** What this plugin adds to in the parser of react-markdown. */
type ParserData = { fromMarkdownExtensions?: unknown[]; micromarkExtensions?: unknown[] };

/**
 * Remark plugin that reads the tables of a text. Not remark-gfm, which also brings footnotes, task lists and automatic
 * links.
 */
function remarkTables(this: { data: () => object }): void {
  const data = this.data() as ParserData;
  (data.micromarkExtensions ??= []).push(gfmTable());
  (data.fromMarkdownExtensions ??= []).push(gfmTableFromMarkdown());
}

export default remarkTables;
