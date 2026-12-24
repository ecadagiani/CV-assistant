import ReactMarkdown from 'react-markdown';

import type { LocalizedText } from '@cv-assistant/contract/payloads.ts';

import { useLanguage } from 'src/i18n';
import { localize } from 'src/utils/localize';

import { rehypePlainText } from './rehypePlainText';
import { REMARK_PLUGINS } from './remarkPlugins';

const REHYPE_PLUGINS = [rehypePlainText];

/** The words of a text in Markdown, without an element around them. */
function PlainMarkdown({ text }: { text: LocalizedText }) {
  const language = useLanguage();
  return (
    <ReactMarkdown rehypePlugins={REHYPE_PLUGINS} remarkPlugins={REMARK_PLUGINS}>
      {localize(text, language)}
    </ReactMarkdown>
  );
}

export default PlainMarkdown;
