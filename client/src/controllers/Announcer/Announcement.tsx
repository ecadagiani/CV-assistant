import { useTranslation } from 'react-i18next';

import type { AnswerMessage } from 'src/store/exchanges';

import PlainMarkdown from 'src/components/Markdown/PlainMarkdown';
import { RESPONSE_TYPE, UNREADABLE } from 'src/constants';

/** What is said of an answer: its text, or the name of its layout, whose content is read in the conversation. */
function Announcement({ answer }: { answer: AnswerMessage }) {
  const { t } = useTranslation();

  switch (answer.type) {
    case RESPONSE_TYPE.EVENT:
      return answer.content.title;
    case RESPONSE_TYPE.FILE:
      return t('announced_file', { name: answer.content.name });
    case RESPONSE_TYPE.IMAGE:
      return t('announced_picture', { alt: answer.content.alt });
    case RESPONSE_TYPE.LLM_RESPONSE:
    case RESPONSE_TYPE.TEXT_WITH_IMAGE:
      return <PlainMarkdown text={answer.content.text} />;
    case RESPONSE_TYPE.SKILLS:
      return t('announced_skills');
    case RESPONSE_TYPE.TEXT_RESPONSE:
      return <PlainMarkdown text={answer.content} />;
    case RESPONSE_TYPE.TIMELINE:
      return t('announced_career', { count: answer.content.events.length });
    case UNREADABLE:
      return t('This message cannot be displayed');
  }
}

export default Announcement;
