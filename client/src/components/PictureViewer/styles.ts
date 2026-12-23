import styled from 'styled-components';

import DialogFrame from 'src/components/Dialog/DialogFrame';
import { wholeWindow } from 'src/components/Dialog/styles';
import { appearLate } from 'src/components/Waiting/styles';
import { MEDIA } from 'src/styles/breakpoints';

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

  @media print {
    display: none;
  }
`;

/** The room of the picture, which scrolls when the picture is higher. */
export const View = styled.div`
  container-type: size;
  display: grid;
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

/** In the middle of the room of the picture, which covers it as soon as it shows. */
export const Loading = styled.div`
  ${appearLate}
  grid-area: 1 / 1;
  place-self: center;
`;

/** What stands for a picture that did not load. */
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

/** Placed by its margins, not by its alignment: a centered picture that overflows would hide its top. */
export const Picture = styled.img`
  --height: 1;
  --width: 1;
  --height-at-full-width: calc(min(var(--width) * 1px, 100cqw) * var(--height) / var(--width));

  grid-area: 1 / 1;
  margin: auto;

  /* The picture is whole in the window. One that would be more than twice as high as it keeps its width instead, and
     scrolls: the second value then goes far over the height of any picture, and limits nothing. */
  max-height: max(100cqh, (var(--height-at-full-width) - 200cqh) * 1000);

  /* whole on the page, under the two lines of its title */
  @media print {
    max-height: 80vh;
  }
`;
