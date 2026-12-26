import ReactMarkdown from 'react-markdown';

import type { LocalizedText } from '@cv-assistant/contract/payloads.ts';

import { useLanguage } from 'src/i18n';
import { localize } from 'src/utils/localize';

import { rehypePlainText } from './plugins/rehypePlainText';
import { REMARK_PLUGINS } from './plugins/remarkPlugins';

const REHYPE_PLUGINS = [rehypePlainText];

/** The words of a text written in Markdown, without any element. */
function PlainMarkdown({ text }: { text: LocalizedText }) {
  const language = useLanguage();
  return (
    <ReactMarkdown rehypePlugins={REHYPE_PLUGINS} remarkPlugins={REMARK_PLUGINS}>
      {localize(text, language)}
    </ReactMarkdown>
  );
}

export default PlainMarkdown;
