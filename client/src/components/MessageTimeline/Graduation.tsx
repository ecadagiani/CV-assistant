import React from 'react';
import { useTranslation } from 'react-i18next';

import * as Styled from './styles';

interface GraduationProps {
  date: Date;
  isFirst?: boolean | undefined;
  isSkip?: boolean | undefined;
  withName?: boolean | undefined;
}

function Graduation({ date, isFirst = false, isSkip = false, withName = false }: GraduationProps) {
  const { i18n } = useTranslation();

  return (
    <Styled.GraduationLine $isFirst={isFirst} $isSkip={isSkip}>
      <Styled.GraduationTick />
      {isSkip && (
        <svg height="100%" width="100%" xmlns="http://www.w3.org/2000/svg">
          <line stroke="var(--scale_color)" strokeLinecap="round" strokeWidth="1" x1="50%" x2="50%" y1="0" y2="10%" />
          <line
            stroke="var(--scale_color)"
            strokeDasharray="var(--graduation_skip_dash_length) var(--graduation_skip_dash_space)"
            strokeDashoffset="0"
            strokeLinecap="round"
            strokeWidth="1"
            x1="50%"
            x2="50%"
            y1="10%"
            y2="90%"
          />
          <line
            stroke="var(--scale_color)"
            strokeLinecap="round"
            strokeWidth="1"
            x1="50%"
            x2="50%"
            y1="90%"
            y2="100%"
          />
        </svg>
      )}
      {withName && (
        <Styled.GraduationName>
          {date.toLocaleString(i18n.language, { month: 'long' })}
          <Styled.GraduationNameYear>{date.getFullYear()}</Styled.GraduationNameYear>
        </Styled.GraduationName>
      )}
    </Styled.GraduationLine>
  );
}

const MemoizedGraduation = React.memo(Graduation);
export default MemoizedGraduation;
