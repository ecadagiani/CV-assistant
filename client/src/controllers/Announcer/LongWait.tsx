import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';

/** A shorter wait is not worth a word. In ms. */
const SHORT_WAIT = 1000;

/** Says that an answer is on its way, once the wait gets long. Mounted for the time of the wait. */
function LongWait() {
  const { t } = useTranslation();
  const [isLong, setIsLong] = useState(false);

  useEffect(function watchTheClock() {
    const timer = setTimeout(() => {
      setIsLong(true);
    }, SHORT_WAIT);
    return () => {
      clearTimeout(timer);
    };
  }, []);

  return isLong && <p>{t('One moment')}</p>;
}

export default LongWait;
