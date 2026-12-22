import type { Components } from 'react-markdown';

import { useTranslation } from 'react-i18next';
import ReactMarkdown from 'react-markdown';
import remarkDirective from 'remark-directive';
import remarkDirectiveRehype from 'remark-directive-rehype';

import type { LocalizedText } from '@cv-assistant/contract/payloads.ts';

import { localize } from 'src/utils/localize';

import IntentLink from './IntentLink';
import remarkOnlyIntentLinks from './remarkOnlyIntentLinks';
import { TextContainer } from './styles';

function Markdown({ text }: { text: LocalizedText }) {
  const { i18n } = useTranslation();

  return (
    <TextContainer>
      <ReactMarkdown
        components={
          // intent-link is our own markdown directive, not an HTML element that react-markdown knows
          { 'intent-link': IntentLink } as Components
        }
        remarkPlugins={[remarkDirective, remarkOnlyIntentLinks, remarkDirectiveRehype]}
      >
        {localize(text, i18n.language)}
      </ReactMarkdown>
    </TextContainer>
  );
}

export default Markdown;
