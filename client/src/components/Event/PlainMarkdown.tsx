import ReactMarkdown from 'react-markdown';

import { rehypePlainText } from './rehypePlainText';

const PLUGINS = [rehypePlainText];

/** The words of a text in Markdown, on one paragraph. */
function PlainMarkdown({ text }: { text: string }) {
  return <ReactMarkdown rehypePlugins={PLUGINS}>{text}</ReactMarkdown>;
}

export default PlainMarkdown;
