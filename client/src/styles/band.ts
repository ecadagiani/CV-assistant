import type { RuleSet } from 'styled-components';

import { css } from 'styled-components';

import { MEDIA } from './breakpoints';

/**
 * The page shows the head above its text, and has room for it: a band of 150 px at least, once the foot has taken its
 * own. The band is 30 % of the page, and leaves 264 px to the text: --band, in the styles of Chat. Not in forced colors:
 * the head has none of its own there. For the elements of the area of the conversation.
 */
export const whenBandFits = (rules: RuleSet<object>) => css`
  @media ${MEDIA.stacked} {
    @media (forced-colors: none) {
      @container page (height >= 500px) {
        @container list (height >= 414px) {
          ${rules}
        }
      }
    }
  }
`;
