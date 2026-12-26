import { useSetAtom } from 'jotai';
import { useTranslation } from 'react-i18next';

import type { Notice } from 'src/store/notices';

import { useConversationActions } from 'src/chat/connection/useConversationActions';
import { DEFAULT_INPUT_MAX_LENGTH, INPUT_TYPE } from 'src/constants';
import { chooseInputAction } from 'src/store/input';
import Waiting from 'src/ui/Waiting';

import ClearedNotice from './ClearedNotice';
import NoticeButton from './NoticeButton';

function NoticeContent({ notice }: { notice: Notice }) {
  const { t } = useTranslation();
  const { retryStart } = useConversationActions();
  const chooseInput = useSetAtom(chooseInputAction);

  const resumeDraft = () => {
    chooseInput(INPUT_TYPE.CONTACT_SIMPLE);
  };

  switch (notice.type) {
    case 'charactersLeft':
      return notice.charactersLeft > 0
        ? t('characters_left', { count: notice.charactersLeft })
        : t('characters_limit', { max: DEFAULT_INPUT_MAX_LENGTH });
    case 'cleared':
      return <ClearedNotice conversationId={notice.conversationId} />;
    case 'draftKept':
      return (
        <>
          {t('Your draft is kept')}
          <NoticeButton onPress={resumeDraft}>{t('Resume')}</NoticeButton>
        </>
      );
    case 'failed':
      return (
        <>
          {t('The conversation could not be opened')}
          <NoticeButton onPress={retryStart}>{t('Try again')}</NoticeButton>
        </>
      );
    case 'lost':
      return (
        <>
          {t('Connection lost')}
          <Waiting />
        </>
      );
    case 'slow':
      return t('The conversation is slow to open');
    case 'textKept':
      return t('An answer is on its way');
  }
}

export default NoticeContent;
