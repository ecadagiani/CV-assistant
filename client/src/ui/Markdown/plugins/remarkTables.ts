import { gfmTableFromMarkdown } from 'mdast-util-gfm-table';
import { gfmTable } from 'micromark-extension-gfm-table';

/** The part of the parser that this plugin extends. */
type ParserData = { fromMarkdownExtensions?: unknown[]; micromarkExtensions?: unknown[] };

/** Reads tables. remark-gfm would also read footnotes, task lists and bare addresses. */
export function remarkTables(this: { data: () => object }): void {
  const data = this.data() as ParserData;
  (data.micromarkExtensions ??= []).push(gfmTable());
  (data.fromMarkdownExtensions ??= []).push(gfmTableFromMarkdown());
}
