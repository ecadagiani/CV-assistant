import { useTranslation } from 'react-i18next';

import AnswerError from 'src/answers/AnswerError';
import Button from 'src/ui/Button';

/**
 * Replaces an answer whose code did not load: the network failed, or a deploy removed the files of the open page.
 * Reloading brings back both the code and the conversation.
 */
function AnswerLoadError() {
  const { t } = useTranslation();
  return (
    <>
      <AnswerError />
      <Button
        onClick={() => {
          window.location.reload();
        }}
      >
        {t('Reload the page')}
      </Button>
    </>
  );
}

export default AnswerLoadError;
