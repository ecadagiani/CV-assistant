/** What the plugins of this folder read and write in a node of the HTML tree. */
export type HtmlNode = {
  children?: HtmlNode[];
  properties?: Record<string, string>;
  tagName?: string;
  type: string;
  value?: string;
};
