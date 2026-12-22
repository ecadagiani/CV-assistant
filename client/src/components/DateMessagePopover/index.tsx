import { useTranslation } from 'react-i18next';

import { getDateTimeText } from 'src/utils/date';

import { DateContainer } from './styles';

function DateMessagePopover({ date }: { date: Date }) {
  const { i18n } = useTranslation();
  const now = new Date();
  const isToday = date.toDateString() === now.toDateString();

  return (
    <DateContainer>
      {isToday
        ? date.toLocaleTimeString(i18n.language, { hour: 'numeric', minute: 'numeric' })
        : getDateTimeText(i18n.language, date, now)}
    </DateContainer>
  );
}

export default DateMessagePopover;
