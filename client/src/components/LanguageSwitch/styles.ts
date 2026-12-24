import styled from 'styled-components';

import { notOnPaper } from 'src/styles/print';

/** The letters end on the edge of the text: their targets go 10 px past it. */
export const Languages = styled.div`
  display: flex;
  min-width: 0; /* with a large font on a phone, the targets share what the name leaves */
  margin-inline: auto -10px;
  font-size: var(--t-small);
  line-height: var(--t-small-line);

  ${notOnPaper}
`;

export const Language = styled.label`
  position: relative;
  display: grid;
  place-items: center;
  width: var(--target);
  height: var(--target);
  color: var(--ink-2);

  /* the radio covers the letters: it takes the press, and the focus of a finger that explores the screen */
  input {
    position: absolute;
    inset: 0;
    width: 100%;
    height: 100%;
    opacity: 0;
    cursor: pointer;
  }

  &:hover,
  &:has(:checked) {
    color: var(--ink-1);
  }

  &:has(:checked) {
    font-weight: 700;
  }

  &:has(:focus-visible) {
    outline: 2px solid var(--signal);
    outline-offset: -2px;
  }
`;

/** The line is there only under the current one: forced colors would show a transparent line under the other too. */
export const Code = styled.span`
  padding: 2px 0 4px;
  text-transform: uppercase;

  :checked + & {
    padding-bottom: 2px;
    border-bottom: 2px solid;
  }
`;
