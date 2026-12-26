import { useTranslation } from 'react-i18next';

import { getDateTimeText } from 'src/utils/messageDate';

import * as Styled from './styles';

/** The line between two conversations, with the date and the time of the second one. */
function ConversationStart({ date }: { date: Date }) {
  const { i18n } = useTranslation();
  const text = getDateTimeText(i18n.language, date);
  return (
    <Styled.Splitter aria-label={text} lang={i18n.language} role="separator">
      {text}
    </Styled.Splitter>
  );
}

export default ConversationStart;
