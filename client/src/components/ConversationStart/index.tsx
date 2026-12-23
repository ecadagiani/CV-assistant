import { useTranslation } from 'react-i18next';

import { getStartText } from 'src/utils/messageDate';

import * as Styled from './styles';

/** The line between two conversations of the visitor, with the start of the second one. */
function ConversationStart({ date }: { date: Date }) {
  const { i18n } = useTranslation();
  const text = getStartText(i18n.language, date);
  return (
    <Styled.Splitter aria-label={text} lang={i18n.language} role="separator">
      {text}
    </Styled.Splitter>
  );
}

export default ConversationStart;
