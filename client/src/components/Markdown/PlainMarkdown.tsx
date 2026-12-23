import { useTranslation } from 'react-i18next';
import ReactMarkdown from 'react-markdown';
import remarkDirective from 'remark-directive';

import type { LocalizedText } from '@cv-assistant/contract/payloads.ts';

import { localize } from 'src/utils/localize';

import { rehypePlainText } from './rehypePlainText';
import remarkOnlyIntentLinks from './remarkOnlyIntentLinks';
import remarkTables from './remarkTables';

const REMARK_PLUGINS = [remarkTables, remarkDirective, remarkOnlyIntentLinks];
const REHYPE_PLUGINS = [rehypePlainText];

/** The words of a text in Markdown, without an element around them. */
function PlainMarkdown({ text }: { text: LocalizedText }) {
  const { i18n } = useTranslation();
  return (
    <ReactMarkdown rehypePlugins={REHYPE_PLUGINS} remarkPlugins={REMARK_PLUGINS}>
      {localize(text, i18n.language)}
    </ReactMarkdown>
  );
}

export default PlainMarkdown;
