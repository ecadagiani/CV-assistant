import styled from 'styled-components';

import { stillBox } from 'src/styles/still';

/** What holds the field shows its focus: a ring would cross its edges. */
export const TextArea = styled.textarea`
  display: block;
  width: 100%;
  min-width: 0;
  margin: 0;
  border: 0;
  border-radius: 0;
  background: none;
  color: inherit;
  font: inherit;
  line-height: var(--t-field-line);
  caret-color: var(--signal);
  caret-shape: block;
  field-sizing: content;
  resize: none;
  scrollbar-width: none;
  ${stillBox}

  &:focus-visible {
    outline: none;
  }

  &::placeholder {
    color: var(--ink-2);
    opacity: 1;
  }
`;
