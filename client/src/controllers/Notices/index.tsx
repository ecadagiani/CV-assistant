import { useAtomValue } from 'jotai';
import { useTranslation } from 'react-i18next';

import { connectionState } from 'src/store/connection';

import * as Styled from './styles';

/** What the visitor must know before they write: one line above the input. */
function Notices() {
  const { t } = useTranslation();
  const connection = useAtomValue(connectionState);

  return (
    <Styled.Notice role="status">
      {(connection === 'failed' || connection === 'lost') && t('Chat is disconnected')}
    </Styled.Notice>
  );
}

export default Notices;
