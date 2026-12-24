import type { Components } from 'react-markdown';

import ReactMarkdown from 'react-markdown';

import type { LocalizedText } from '@cv-assistant/contract/payloads.ts';

import { useLanguage } from 'src/i18n';
import { localize } from 'src/utils/localize';

import CodeBlock from './CodeBlock';
import { dropTableStart } from './dropTableStart';
import IntentLink from './IntentLink';
import { rehypeFrenchSpacing } from './plugins/rehypeFrenchSpacing';
import { rehypeLastLine } from './plugins/rehypeLastLine';
import { rehypeTitles } from './plugins/rehypeTitles';
import { REMARK_PLUGINS } from './plugins/remarkPlugins';
import * as Styled from './styles';
import Table from './Table';
import TextLink from './TextLink';

type MarkdownProps = {
  /** The end of the text is still to come: a cell ends its last line. */
  isBeingWritten?: boolean | undefined;
  text: LocalizedText;
};

const REHYPE_PLUGINS = [rehypeTitles, rehypeFrenchSpacing];
const GROWING_REHYPE_PLUGINS = [...REHYPE_PLUGINS, rehypeLastLine];

// the type knows the elements of HTML alone, not `intent-link`
const COMPONENTS = {
  a: TextLink,
  // the AI could give a picture any address: the text keeps its words alone
  img: ({ alt }) => alt,
  'intent-link': IntentLink,
  pre: CodeBlock,
  table: Table,
} as Components;

/** A text of the assistant, written in Markdown. */
function Markdown({ isBeingWritten = false, text }: MarkdownProps) {
  const source = localize(text, useLanguage());

  return (
    <Styled.Text>
      <ReactMarkdown
        components={COMPONENTS}
        rehypePlugins={isBeingWritten ? GROWING_REHYPE_PLUGINS : REHYPE_PLUGINS}
        remarkPlugins={REMARK_PLUGINS}
      >
        {isBeingWritten ? dropTableStart(source) : source}
      </ReactMarkdown>
    </Styled.Text>
  );
}

export default Markdown;
