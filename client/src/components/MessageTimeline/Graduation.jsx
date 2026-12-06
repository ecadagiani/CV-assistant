import PropTypes from 'prop-types';
import React from 'react';
import { useTranslation } from 'react-i18next';

import * as Styled from './styles';

function Graduation({ date, isFirst = false, isLast = false, isSkip = false, withName = false }) {
  const { i18n } = useTranslation();

  return (
    <Styled.GraduationLine $isFirst={isFirst} $isLast={isLast} $isSkip={isSkip}>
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

Graduation.propTypes = {
  date: PropTypes.instanceOf(Date).isRequired,
  isFirst: PropTypes.bool,
  isLast: PropTypes.bool,
  isSkip: PropTypes.bool,
  withName: PropTypes.bool,
};

const MemoizedGraduation = React.memo(Graduation);
export default MemoizedGraduation;
