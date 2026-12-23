import styled from 'styled-components';

/** Over the end of the conversation, on the right of the input. */
export const WayDown = styled.div`
  position: absolute;
  inset: auto var(--inline-end) 100% var(--inline-start);
  z-index: var(--z-line);
  display: flex;
  justify-content: flex-end;
  pointer-events: none;

  > * {
    pointer-events: auto;
  }

  /* the text of the conversation passes under the box of the button */
  > button > span {
    background: var(--panel);
  }
`;
