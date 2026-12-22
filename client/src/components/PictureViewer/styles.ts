import styled from 'styled-components';

import DialogFrame from 'src/components/Dialog/DialogFrame';
import { MEDIA } from 'src/styles/breakpoints';

/** The whole window, minus the notch of a phone. */
export const Frame = styled(DialogFrame)`
  width: 100%;
  height: 100dvh;
  max-height: none;
  padding: env(safe-area-inset-top) env(safe-area-inset-right) env(safe-area-inset-bottom) env(safe-area-inset-left);
  border: 0;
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
`;

export const Steps = styled.div`
  display: flex;
  align-items: center;
  font-size: var(--t-ui);
  line-height: var(--t-ui-line);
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
`;

/** Placed by its margins, not by its alignment: a centered picture that overflows would hide its top. */
export const Picture = styled.img`
  --height: 1;
  --width: 1;
  --height-at-full-width: calc(min(var(--width) * 1px, 100cqw) * var(--height) / var(--width));

  margin: auto;

  /* The picture is whole in the window. One that would be more than twice as high as it keeps its width instead, and
     scrolls: the second value then goes far over the height of any picture, and limits nothing. */
  max-height: max(100cqh, (var(--height-at-full-width) - 200cqh) * 1000);
`;
