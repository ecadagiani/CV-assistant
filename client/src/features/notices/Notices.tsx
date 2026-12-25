import { useAtomValue } from 'jotai';

import { CHARACTERS_LEFT_SHOWN, currentNoticeState } from 'src/store/notices';

import NoticeContent from './NoticeContent';
import * as Styled from './styles';

/** The only counts that a screen reader announces: one at every key would drown out what the visitor types. */
const SPOKEN_COUNTS = new Set([0, 10, CHARACTERS_LEFT_SHOWN]);

/** What the visitor must know before they write, in one line above the input. */
function Notices() {
  const notice = useAtomValue(currentNoticeState);
  const isSilent = notice?.type === 'charactersLeft' && !SPOKEN_COUNTS.has(notice.charactersLeft);

  return (
    // in the page even when empty: a screen reader only announces the text added to it later
    <Styled.NoticeLine aria-live={isSilent ? 'off' : undefined} role="status">
      {notice && <NoticeContent notice={notice} />}
    </Styled.NoticeLine>
  );
}

export default Notices;
