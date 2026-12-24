import type { ReactNode } from 'react';

import { useAtomValue, useSetAtom } from 'jotai';
import { useTranslation } from 'react-i18next';

import type { Notice } from 'src/store/notices';

import { useSocket } from 'src/chat/socket/useSocket';
import Waiting from 'src/components/Waiting';
import { DEFAULT_INPUT_MAX_LENGTH, INPUT_TYPE } from 'src/constants';
import { chooseInputState } from 'src/store/input';
import { CHARACTERS_LEFT_SHOWN, currentNoticeState } from 'src/store/notices';

import ClearedNotice from './ClearedNotice';
import NoticeButton from './NoticeButton';
import * as Styled from './styles';

/** The counts of characters that a screen reader says: at each key, it would cover what the visitor types. */
const SPOKEN_COUNTS = new Set([0, 10, CHARACTERS_LEFT_SHOWN]);

function NoticeContent({ notice }: { notice: Notice }): ReactNode {
  const { t } = useTranslation();
  const { retryStart } = useSocket();
  const chooseInput = useSetAtom(chooseInputState);

  switch (notice.type) {
    case 'charactersLeft':
      return notice.charactersLeft > 0
        ? t('charactersLeft', { count: notice.charactersLeft })
        : t('charactersLimit', { max: DEFAULT_INPUT_MAX_LENGTH });
    case 'cleared':
      return <ClearedNotice conversationId={notice.conversationId} />;
    case 'draftKept':
      return (
        <>
          {t('Your draft is kept')}
          <NoticeButton
            onPress={() => {
              chooseInput(INPUT_TYPE.CONTACT_SIMPLE);
            }}
          >
            {t('Resume')}
          </NoticeButton>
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

/** What the visitor must know before they write: one line above the input, in the page even empty, to be announced. */
function Notices() {
  const notice = useAtomValue(currentNoticeState);
  const isSilent = notice?.type === 'charactersLeft' && !SPOKEN_COUNTS.has(notice.charactersLeft);

  return (
    <Styled.Notice aria-live={isSilent ? 'off' : undefined} role="status">
      {notice && <NoticeContent notice={notice} />}
    </Styled.Notice>
  );
}

export default Notices;
