import { useTranslation } from 'react-i18next';

import AnswerNote from 'src/components/AnswerNote';

/** Stands for a message that failed to render: a plain sentence, without the Markdown, which may be what failed. */
function AnswerError() {
  const { t } = useTranslation();
  return <AnswerNote>{t('This message cannot be displayed')}</AnswerNote>;
}

export default AnswerError;
