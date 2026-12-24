import { useTranslation } from 'react-i18next';

import AnswerNote from './AnswerNote';

/** Replaces a message that failed to render. It does not use Markdown, which may be what failed. */
function AnswerError() {
  const { t } = useTranslation();
  return <AnswerNote>{t('This message cannot be displayed')}</AnswerNote>;
}

export default AnswerError;
