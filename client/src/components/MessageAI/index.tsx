import { useTranslation } from 'react-i18next';

import CheckIcon from 'src/assets/icons/check.svg?react';
import DateMessagePopover from 'src/components/DateMessagePopover';
import Markdown from 'src/components/Markdown';
import { IntentLinkContext } from 'src/components/Markdown/intentLinkContext';
import { Bubble, BubbleContainer } from 'src/components/MessageBubble/styles';
import useMessageDate from 'src/hooks/useMessageDate';
import { useUniqId } from 'src/hooks/useUniqId';

import MessageLine from '../MessageLine';
import Tooltip from '../Tooltip';
import { AIBadge } from './styles';

function MessageAI({ date, isVerified, text }: { date: Date; isVerified: boolean; text: string }) {
  const id = useUniqId();
  const { t } = useTranslation();
  const { displayDate, toggleDate } = useMessageDate();

  return (
    <MessageLine>
      <BubbleContainer $isOwn={false}>
        <Bubble onClick={toggleDate}>
          {/* the intent links of an AI answer render as plain text */}
          <IntentLinkContext value={null}>
            <Markdown text={text} />
          </IntentLinkContext>
          <AIBadge data-tooltip-id={`message_ai_tooltip${id}`}>
            {t('AI')}
            {isVerified && <CheckIcon />}
          </AIBadge>
          <Tooltip
            content={t(
              isVerified
                ? 'This message was produced by an artificial intelligence and verified'
                : 'This message was produced by an artificial intelligence',
            )}
            id={`message_ai_tooltip${id}`}
            place="top"
          />
        </Bubble>
        {displayDate && <DateMessagePopover date={date} />}
      </BubbleContainer>
    </MessageLine>
  );
}

export default MessageAI;
