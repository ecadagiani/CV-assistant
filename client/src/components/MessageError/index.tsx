import { useTranslation } from 'react-i18next';

import { Bubble, BubbleContainer } from 'src/components/MessageBubble/styles';

/**
 * Stands for a message that failed to render. Plain text, without the markdown of the other bubbles, which may be what
 * failed.
 */
function MessageError({ isOwn }: { isOwn: boolean }) {
  const { t } = useTranslation();

  return (
    <BubbleContainer $isOwn={isOwn}>
      <Bubble>{t('This message cannot be displayed')}</Bubble>
    </BubbleContainer>
  );
}

export default MessageError;
