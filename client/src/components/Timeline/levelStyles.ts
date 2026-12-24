import { css } from 'styled-components';

import type { Level } from './monthLevels';

const COLORS: Record<Level, string> = {
  0: 'var(--level-0)',
  1: 'var(--level-1)',
  2: 'var(--level-2)',
  3: 'var(--ink-1)',
  now: 'var(--signal)',
};

/** In the colors of the visitor, which have no shades, a square fills up instead. */
const HEIGHTS: Record<Level, string> = { 0: '0%', 1: '33%', 2: '67%', 3: '100%', now: '100%' };

export const levelStyle = css<{ $level: Level }>`
  background: ${({ $level }) => COLORS[$level]};

  @media (forced-colors: active) {
    border: 1px solid ${({ $level }) => ($level === 'now' ? 'var(--signal)' : 'var(--ink-1)')};
    background: linear-gradient(
      to top,
      ${({ $level }) => COLORS[$level]} ${({ $level }) => HEIGHTS[$level]},
      var(--ground) 0
    );
    forced-color-adjust: none;
  }
`;
