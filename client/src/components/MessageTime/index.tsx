import { useTranslation } from 'react-i18next';

import { useToday } from 'src/hooks/useToday';
import { getPastDayText, getTimeText } from 'src/utils/messageDate';

/** When a message was sent: the time, after its day when that is not today. */
function MessageTime({ date }: { date: Date }) {
  const { i18n, t } = useTranslation();
  const day = getPastDayText(i18n.language, date, useToday());
  const time = getTimeText(i18n.language, date);
  return day ? t('date_at_time', { date: day, time }) : time;
}

export default MessageTime;
