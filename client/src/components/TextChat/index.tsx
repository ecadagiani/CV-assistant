import type { ReactNode } from 'react';
import type { Components } from 'react-markdown';

import { useMemo } from 'react';
import { useTranslation } from 'react-i18next';
import ReactMarkdown from 'react-markdown';
import remarkDirective from 'remark-directive';
import remarkDirectiveRehype from 'remark-directive-rehype';

import type { LocalizedText } from 'contract/payloads';

import IntentLink from './IntentLink';
import { TextContainer } from './styles';

const DisabledIntentLink = ({ children }: { children?: ReactNode }) => children;

function TextChat({
  disableIntentLink = false,
  text,
}: {
  disableIntentLink?: boolean | undefined;
  text: LocalizedText;
}) {
  const { i18n } = useTranslation();
  const textToDisplay = useMemo(() => {
    if (typeof text === 'object') {
      return i18n.language === 'fr' ? text.fr : text.en;
    }
    return text;
  }, [i18n.language, text]);

  return (
    <TextContainer>
      <ReactMarkdown
        components={
          // intent-link is our own markdown directive, not an HTML element that react-markdown knows
          { 'intent-link': disableIntentLink ? DisabledIntentLink : IntentLink } as Components
        }
        remarkPlugins={[remarkDirective, remarkDirectiveRehype]}
      >
        {textToDisplay}
      </ReactMarkdown>
    </TextContainer>
  );
}

export default TextChat;
