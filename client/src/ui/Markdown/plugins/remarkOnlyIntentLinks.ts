/** What this plugin reads and writes in a node of the Markdown tree. */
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

const DIRECTIVES = new Set(['containerDirective', 'leafDirective', 'textDirective']);

/** The attributes that IntentLink reads. */
const INTENT_LINK_ATTRIBUTES = new Set(['autoSend', 'input', 'payload']);

function toIntentLink(directive: MarkdownNode): MarkdownNode {
  const attributes = Object.entries(directive.attributes ?? {}).filter(([name]) => INTENT_LINK_ATTRIBUTES.has(name));
  return { ...directive, data: { hName: 'intent-link', hProperties: Object.fromEntries(attributes) } };
}

function toWrittenText({ position, type }: MarkdownNode, source: string): MarkdownNode {
  const text = { type: 'text', value: source.slice(position?.start.offset, position?.end.offset) };
  return type === 'textDirective' ? text : { children: [text], type: 'paragraph' };
}

function keepIntentLinks(node: MarkdownNode, source: string): MarkdownNode {
  const isDirective = DIRECTIVES.has(node.type);
  if (isDirective && node.name !== 'intent-link') return toWrittenText(node, source);

  const kept = isDirective ? toIntentLink(node) : node;
  return kept.children ? { ...kept, children: kept.children.map((child) => keepIntentLinks(child, source)) } : kept;
}

/**
 * Turns the directives of remark-directive into elements: only `:intent-link[…]{…}`, which becomes an `intent-link`. The
 * AI could write any other one, such as `::iframe{srcdoc=…}`: it goes back to the text it was written with.
 */
export const remarkOnlyIntentLinks =
  () =>
  (tree: MarkdownNode, file: { value: unknown }): MarkdownNode =>
    keepIntentLinks(tree, String(file.value));
