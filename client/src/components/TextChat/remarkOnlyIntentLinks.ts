/** What this plugin reads in a node of the markdown tree. */
type MarkdownNode = {
  children?: MarkdownNode[];
  name?: string;
  position?: { end: { offset?: number }; start: { offset?: number } };
  type: string;
  value?: string;
};

const DIRECTIVES = new Set(['containerDirective', 'leafDirective', 'textDirective']);

/**
 * Remark plugin, to run between remark-directive and remark-directive-rehype, which turns any directive into the HTML
 * element of its name. The text of the LLM could hold `::iframe{srcdoc=…}`, which the server does not see as HTML:
 * every directive other than `:intent-link` becomes the text it was written with, in a tree that has no other element.
 */
function remarkOnlyIntentLinks() {
  return (tree: MarkdownNode, file: { value: unknown }): void => {
    const source = String(file.value);

    const toText = ({ position, type }: MarkdownNode): MarkdownNode => {
      const text = { type: 'text', value: source.slice(position?.start.offset, position?.end.offset) };
      return type === 'textDirective' ? text : { children: [text], type: 'paragraph' };
    };
    const keepIntentLinks = (node: MarkdownNode): void => {
      if (!node.children) return;
      node.children = node.children.map((child) => {
        if (DIRECTIVES.has(child.type) && child.name !== 'intent-link') return toText(child);
        keepIntentLinks(child);
        return child;
      });
    };
    keepIntentLinks(tree);
  };
}

export default remarkOnlyIntentLinks;
