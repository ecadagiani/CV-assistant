import React from 'react';
import { useTranslation } from 'react-i18next';

import { DateContainer } from './styles';

function DateMessagePopover({ date }: { date: Date }) {
  const { i18n } = useTranslation();
  const isPreviousDay = new Date().getDate() - date.getDate() === 1;

  return (
    <DateContainer>
      {isPreviousDay
        ? date.toLocaleString(i18n.language, {
            day: 'numeric',
            hour: 'numeric',
            minute: 'numeric',
            month: 'numeric',
          })
        : date.toLocaleTimeString(i18n.language, { hour: 'numeric', minute: 'numeric' })}
    </DateContainer>
  );
}

const MemoizedDateMessagePopover = React.memo(DateMessagePopover);
export default MemoizedDateMessagePopover;
