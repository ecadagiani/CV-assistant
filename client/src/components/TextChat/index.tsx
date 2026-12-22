import type { Components } from 'react-markdown';

import { useTranslation } from 'react-i18next';
import ReactMarkdown from 'react-markdown';
import remarkDirective from 'remark-directive';
import remarkDirectiveRehype from 'remark-directive-rehype';

import type { LocalizedText } from '@cv-assistant/contract/payloads.ts';

import IntentLink from './IntentLink';
import remarkOnlyIntentLinks from './remarkOnlyIntentLinks';
import { TextContainer } from './styles';

function TextChat({ text }: { text: LocalizedText }) {
  const { i18n } = useTranslation();
  const textToDisplay = typeof text === 'object' ? (i18n.language === 'fr' ? text.fr : text.en) : text;

  return (
    <TextContainer>
      <ReactMarkdown
        components={
          // intent-link is our own markdown directive, not an HTML element that react-markdown knows
          { 'intent-link': IntentLink } as Components
        }
        remarkPlugins={[remarkDirective, remarkOnlyIntentLinks, remarkDirectiveRehype]}
      >
        {textToDisplay}
      </ReactMarkdown>
    </TextContainer>
  );
}

export default TextChat;
