import { useTranslation } from 'react-i18next';

import AnswerError from 'src/components/AnswerError';
import Button from 'src/components/Button';

/**
 * Stands for an answer whose code did not come. A new page gets it with the conversation, whatever kept it away: a
 * network that failed, a deploy that removed the files of the open page, or a browser that never asks twice for a file.
 */
function MissingLayout() {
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

export default MissingLayout;
