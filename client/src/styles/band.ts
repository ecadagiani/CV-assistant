import type { RuleSet } from 'styled-components';

import { css } from 'styled-components';

import { MEDIA } from './breakpoints';

/** Above the text, the head takes a band at the top of the page: a share of its height, and never less than this. In px. */
const MIN_HEIGHT = 150;
const SHARE = 0.3;
/** What the band leaves to the text. */
const TEXT_HEIGHT = 264;
/** Around the head in its band. The notch of the screen can ask for more above it. */
const ABOVE = 28;
const UNDER = 6;

export const BAND = {
  above: `${String(ABOVE)}px`,
  /** The share of the page, as long as the text keeps its room. The styles of Chat give it one more limit. */
  height: `min(var(--page-height) * ${String(SHARE)}, 100cqh - ${String(TEXT_HEIGHT)}px)`,
  margins: `${String(ABOVE + UNDER)}px`,
  minHeadHeight: `${String(MIN_HEIGHT - ABOVE - UNDER)}px`,
  minHeight: `${String(MIN_HEIGHT)}px`,
  under: `${String(UNDER)}px`,
} as const;

/** While the keyboard of a touch screen is open, the text takes the place of the head: see useVisibleViewport. */
export const NO_KEYBOARD = ':root:not([data-keyboard])';

/**
 * The page shows the head above its text, and has room for the smallest band once the foot has taken its own. Not in
 * forced colors: the head has none of its own there. For the elements of the area of the conversation.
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
