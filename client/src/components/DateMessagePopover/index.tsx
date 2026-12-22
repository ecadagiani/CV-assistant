import { useTranslation } from 'react-i18next';

import { DateContainer } from './styles';

function DateMessagePopover({ date }: { date: Date }) {
  const { i18n } = useTranslation();
  const now = new Date();
  const isToday = date.toDateString() === now.toDateString();

  return (
    <DateContainer>
      {isToday
        ? date.toLocaleTimeString(i18n.language, { hour: 'numeric', minute: 'numeric' })
        : date.toLocaleString(i18n.language, {
            day: 'numeric',
            hour: 'numeric',
            minute: 'numeric',
            month: 'numeric',
            year: date.getFullYear() === now.getFullYear() ? undefined : 'numeric',
          })}
    </DateContainer>
  );
}

export default DateMessagePopover;
