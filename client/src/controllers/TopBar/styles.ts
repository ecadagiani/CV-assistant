import styled from 'styled-components';

export const TopBar = styled.header`
  position: absolute;
  inset: var(--top-line) var(--inline-end) auto var(--inline-start);
  z-index: var(--z-line);
  display: flex;
  align-items: center;
  max-width: 40rem;
  height: var(--target);

  /* the conversation scrolls under it */
  pointer-events: none;

  > * {
    pointer-events: auto;
  }

  :root[data-keyboard] & {
    display: none;
  }

  @container page (height < 320px) {
    display: none;
  }
`;

export const Name = styled.h1`
  font-size: var(--t-ui);
  font-weight: 700;
  line-height: var(--t-ui-line);
  white-space: nowrap;
`;
