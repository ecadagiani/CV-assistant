import type { RuleSet } from 'styled-components';

import { css } from 'styled-components';

import { MEDIA } from './breakpoints';

// The band of the head, at the top of a page that shows it above the text. In px, but for the share of the page.
const MIN_HEIGHT = 150;
const SHARE = 0.3;
/** What the band leaves to the text. */
const TEXT_HEIGHT = 264;
/** The margins of the head in its band. A notch can need more above it. */
const ABOVE = 28;
const UNDER = 6;

export const BAND = {
  above: `${String(ABOVE)}px`,
  height: `min(var(--page-height) * ${String(SHARE)}, 100cqh - ${String(TEXT_HEIGHT)}px)`,
  margins: `${String(ABOVE + UNDER)}px`,
  minHeadHeight: `${String(MIN_HEIGHT - ABOVE - UNDER)}px`,
  minHeight: `${String(MIN_HEIGHT)}px`,
  under: `${String(UNDER)}px`,
} as const;

/** The text takes the place of the head while the keyboard of a touch screen is open. */
export const NO_KEYBOARD = ':root:not([data-keyboard])';

/**
 * Rules for a page that shows the head above the text, and is high enough for the smallest band. Not in forced colors,
 * which hide the head. Only for what is inside the conversation: it reads the size of its containers.
 */
export const whenBandFits = (rules: RuleSet<object>) => css`
  @media ${MEDIA.stacked} {
    @media (forced-colors: none) {
      @container page (height >= ${MIN_HEIGHT / SHARE}px) {
        @container list (height >= ${MIN_HEIGHT + TEXT_HEIGHT}px) {
          ${rules}
        }
      }
    }
  }
`;
