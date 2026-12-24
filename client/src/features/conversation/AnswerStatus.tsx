import { useAtomValue } from 'jotai';
import { useTranslation } from 'react-i18next';

import AnswerNote from 'src/answers/AnswerNote';
import { isWaitingVisibleState } from 'src/store/answer';
import { isAnswerMissingState } from 'src/store/delivery';
import Waiting from 'src/ui/Waiting';

/** Says that the answer to the last question is on its way, or that none came. */
function AnswerStatus() {
  const { t } = useTranslation();
  const isAwaited = useAtomValue(isWaitingVisibleState);
  const isMissing = useAtomValue(isAnswerMissingState);

  if (isAwaited) return <Waiting />;
  if (isMissing) return <AnswerNote>{t('No answer')}</AnswerNote>;
  return null;
}

export default AnswerStatus;
