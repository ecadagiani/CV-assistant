import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';

const SHORT_WAIT = 1000; // ms

/** Says that an answer is on its way, once the wait gets long. Mounted for as long as the wait lasts. */
function LongWait() {
  const { t } = useTranslation();
  const [isLong, setIsLong] = useState(false);

  useEffect(function startTimer() {
    const timer = setTimeout(() => {
      setIsLong(true);
    }, SHORT_WAIT);
    return function stopTimer() {
      clearTimeout(timer);
    };
  }, []);

  return isLong && <p>{t('One moment')}</p>;
}

export default LongWait;
