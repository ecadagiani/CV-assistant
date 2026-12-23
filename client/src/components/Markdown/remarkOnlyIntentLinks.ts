/** What this plugin reads and writes in a node of the markdown tree. */
type MarkdownNode = {
  attributes?: null | Record<string, string>;
  children?: MarkdownNode[];
  /** The HTML element that the node becomes. */
  data?: { hName: string; hProperties: Record<string, string> };
  name?: string;
  position?: { end: { offset?: number }; start: { offset?: number } };
  type: string;
  value?: string;
};

/** The attributes that IntentLink reads. */
const INTENT_LINK_ATTRIBUTES = new Set(['autoSend', 'input', 'payload']);

const DIRECTIVES = new Set(['containerDirective', 'leafDirective', 'textDirective']);

/**
 * Remark plugin, to run after remark-directive: `:intent-link[…]{…}` becomes an `intent-link` element, with the
 * attributes that IntentLink reads. The text of the LLM could hold any other directive, such as `::iframe{srcdoc=…}`,
 * which the server does not see as HTML: it becomes the text it was written with, never an element.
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
        if (DIRECTIVES.has(child.type)) {
          if (child.name !== 'intent-link') return toText(child);
          const attributes = Object.entries(child.attributes ?? {});
          child.data = {
            hName: child.name,
            hProperties: Object.fromEntries(attributes.filter(([name]) => INTENT_LINK_ATTRIBUTES.has(name))),
          };
        }
        keepIntentLinks(child);
        return child;
      });
    };
    keepIntentLinks(tree);
  };
}

export default remarkOnlyIntentLinks;
