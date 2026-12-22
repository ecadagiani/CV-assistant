import unescape from 'lodash/unescape';

/** What this plugin reads in a node of the markdown tree. */
type MarkdownNode = {
  attributes?: null | Record<string, string>;
  children?: MarkdownNode[];
  name?: string;
  position?: { end: { offset?: number }; start: { offset?: number } };
  type: string;
  value?: string;
};

/** The attributes that IntentLink reads: remark-directive-rehype throws on some others, such as `constructor`. */
const INTENT_LINK_ATTRIBUTES = new Set(['autoSend', 'input', 'payload']);

const DIRECTIVES = new Set(['containerDirective', 'leafDirective', 'textDirective']);

/**
 * Remark plugin, to run between remark-directive and remark-directive-rehype, which turns any directive into the HTML
 * element of its name. The text of the LLM could hold `::iframe{srcdoc=…}`, which the server does not see as HTML:
 * every directive other than `:intent-link` becomes the text it was written with, so no other directive creates an
 * element.
 */
function remarkOnlyIntentLinks() {
  return (tree: MarkdownNode, file: { value: unknown }): void => {
    const source = String(file.value);

    const toText = ({ position, type }: MarkdownNode): MarkdownNode => {
      // the server escapes the HTML of the text, which only a parsed markdown text decodes: a text node stays a text
      const text = { type: 'text', value: unescape(source.slice(position?.start.offset, position?.end.offset)) };
      return type === 'textDirective' ? text : { children: [text], type: 'paragraph' };
    };
    const keepIntentLinks = (node: MarkdownNode): void => {
      if (!node.children) return;
      node.children = node.children.map((child) => {
        if (DIRECTIVES.has(child.type)) {
          if (child.name !== 'intent-link') return toText(child);
          child.attributes = Object.fromEntries(
            Object.entries(child.attributes ?? {}).filter(([name]) => INTENT_LINK_ATTRIBUTES.has(name)),
          );
        }
        keepIntentLinks(child);
        return child;
      });
    };
    keepIntentLinks(tree);
  };
}

export default remarkOnlyIntentLinks;
