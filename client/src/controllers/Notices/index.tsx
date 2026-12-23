import { useAtomValue } from 'jotai';
import { useTranslation } from 'react-i18next';

import { isOfflineState } from 'src/store/connection';

import * as Styled from './styles';

/** What the visitor must know before they write: one line above the input. */
function Notices() {
  const { t } = useTranslation();
  const isOffline = useAtomValue(isOfflineState);

  return <Styled.Notice role="status">{isOffline && t('Chat is disconnected')}</Styled.Notice>;
}

export default Notices;
