import styled from 'styled-components';

import { MEDIA } from 'src/styles/breakpoints';
import { notOnPaper } from 'src/styles/print';
import DialogFrame from 'src/ui/Dialog/DialogFrame';
import { wholeWindow } from 'src/ui/Dialog/styles';
import PlayableImage from 'src/ui/PlayableImage';
import PlayButtonBase from 'src/ui/PlayableImage/PlayButton';
import { appearLate } from 'src/ui/Waiting/styles';

export const Frame = styled(DialogFrame)`
  ${wholeWindow}

  @media print {
    height: auto;
  }
`;

export const Title = styled.h2`
  flex: 1;
  align-self: center;
  min-width: 0;
  padding-inline: 1.5rem;
  overflow: hidden;
  font-size: var(--t-ui);
  font-weight: 700;
  line-height: var(--t-ui-line);
  text-overflow: ellipsis;
  white-space: nowrap;

  @media ${MEDIA.phone} {
    padding-inline: 1rem;
  }

  @media print {
    padding-block: 0.75rem;
  }
`;

export const Steps = styled.div`
  display: flex;
  align-items: center;
  font-size: var(--t-ui);
  line-height: var(--t-ui-line);

  ${notOnPaper}
`;

/** Holds the picture, and scrolls when it is too tall. */
export const View = styled.div`
  container-type: size;
  display: grid;
  grid-template-rows: 1fr auto;
  flex: 1;
  min-height: 0;
  padding: 1rem;
  overflow: auto;
  overscroll-behavior: contain;

  &:focus-visible {
    outline-offset: -4px;
  }

  @media ${MEDIA.phone} {
    padding: 0;
  }

  @media print {
    container-type: normal;
    overflow: visible;
  }
`;

/** In the middle of the view, where the picture covers it as soon as it shows. */
export const Loading = styled.div`
  ${appearLate}
  grid-area: 1 / 1;
  place-self: center;
`;

/** Replaces a picture that did not load. */
export const Failure = styled.div`
  place-self: center;
  max-width: 40rem;
  padding: 1rem;
  text-align: center;
  text-wrap: balance;

  :last-child {
    color: var(--ink-2);
    font-size: var(--t-ui);
  }
`;

/** Centered by its margins: an alignment would hide the top of a picture that overflows. */
export const Picture = styled(PlayableImage)<{ $canPlay: boolean }>`
  --height: 1;
  --width: 1;
  --height-at-full-width: calc(min(var(--width) * 1px, 100cqw) * var(--height) / var(--width));
  --free-height: ${({ $canPlay }) => ($canPlay ? 'calc(100cqh - var(--target))' : '100cqh')};

  grid-area: 1 / 1;
  margin: auto;

  /* The whole picture fits in the window. One that would be more than twice as tall keeps its full width instead, and
     scrolls: the second value, negative for the others, is then too large to limit anything. */
  max-height: max(var(--free-height), (var(--height-at-full-width) - 200cqh) * 1000);

  /* whole on the page, under the two lines of its title */
  @media print {
    max-height: 80vh;
  }
`;

/** Under the picture, as wide as the window: its negative margins cancel the padding of the view. */
export const PlayButton = styled(PlayButtonBase)`
  width: auto;
  margin: 1rem -1rem -1rem;
  padding-inline: 1.5rem;

  @media ${MEDIA.phone} {
    margin: 0;
    padding-inline: 1rem;
  }
`;
