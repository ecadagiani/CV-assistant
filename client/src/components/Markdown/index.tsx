import type { Components } from 'react-markdown';

import { useTranslation } from 'react-i18next';
import ReactMarkdown from 'react-markdown';
import remarkDirective from 'remark-directive';

import type { LocalizedText } from '@cv-assistant/contract/payloads.ts';

import { localize } from 'src/utils/localize';

import CodeBlock from './CodeBlock';
import { holdTableStart } from './holdTableStart';
import IntentLink from './IntentLink';
import { rehypeFrenchSpacing } from './rehypeFrenchSpacing';
import { rehypeLastLine } from './rehypeLastLine';
import { rehypeTitles } from './rehypeTitles';
import remarkOnlyIntentLinks from './remarkOnlyIntentLinks';
import remarkTables from './remarkTables';
import * as Styled from './styles';
import Table from './Table';
import TextLink from './TextLink';

type MarkdownProps = {
  /** The end of the text is still to come: a cell ends its last line. */
  isBeingWritten?: boolean | undefined;
  text: LocalizedText;
};

const REMARK_PLUGINS = [remarkTables, remarkDirective, remarkOnlyIntentLinks];
const REHYPE_PLUGINS = [rehypeTitles, rehypeFrenchSpacing];
const GROWING_REHYPE_PLUGINS = [...REHYPE_PLUGINS, rehypeLastLine];

// intent-link is the element of our own plugin, which react-markdown does not know
const COMPONENTS = {
  a: TextLink,
  // no answer has a picture of its own in its text: its address would come from the LLM
  img: ({ alt }) => alt,
  'intent-link': IntentLink,
  pre: CodeBlock,
  table: Table,
} as Components;

/**
 * A text of the assistant. The elements of a text that grows stay in the page: each one keeps its place among its
 * siblings, so React only changes the last ones.
 */
function Markdown({ isBeingWritten = false, text }: MarkdownProps) {
  const { i18n } = useTranslation();
  const source = localize(text, i18n.language);

  return (
    <Styled.Text>
      <ReactMarkdown
        components={COMPONENTS}
        rehypePlugins={isBeingWritten ? GROWING_REHYPE_PLUGINS : REHYPE_PLUGINS}
        remarkPlugins={REMARK_PLUGINS}
      >
        {isBeingWritten ? holdTableStart(source) : source}
      </ReactMarkdown>
    </Styled.Text>
  );
}

export default Markdown;
