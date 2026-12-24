/** The styles of one field of the form: its label, its value and its error. */
import styled, { css } from 'styled-components';

import TextArea from 'src/components/TextArea';
import { MEDIA } from 'src/styles/breakpoints';

/** In a page this low, a phone in landscape with its keyboard open, there is room for the field with the focus alone. */
export const FIELD_ALONE = '@container page (height < 10rem)';

export const errorStyle = css`
  --t-glyph: 1em;

  color: var(--signal);
  font-size: var(--t-small);
`;

/** The second field of a row. On a phone, each field has its own. */
const besideStyle = css`
  &:nth-child(2) {
    border-inline-start: 1px solid var(--rule);

    @media ${MEDIA.phone} {
      border-inline-start: 0;
    }
  }
`;

const frameStyle = css`
  outline: 2px solid var(--frame);
  outline-offset: -1px;
`;

export const Field = styled.div<{ $isWide: boolean; $isWrong: boolean }>`
  --frame: ${({ $isWrong }) => ($isWrong ? 'var(--signal)' : 'var(--ink-1)')};

  display: grid;
  align-content: start;
  border-bottom: 1px solid var(--rule);

  ${({ $isWide }) => ($isWide ? 'grid-column: 1 / -1;' : besideStyle)}
  ${({ $isWrong }) => $isWrong && frameStyle}

  &:focus-within {
    ${frameStyle}
  }

  ${FIELD_ALONE} {
    grid-template-columns: auto minmax(0, 1fr);
    align-items: center;
    border: 0;

    /* no height, and still in the way of the keys that go to the next field */
    :focus-within > &:not(:focus-within) {
      height: 0;
      overflow: hidden;
    }
  }
`;

export const Label = styled.label`
  padding: 8px 16px 0;
  color: var(--ink-2);
  font-size: var(--t-small);
  line-height: 1rem;

  ${FIELD_ALONE} {
    padding-block: 0;
  }

  ${Field}:focus-within & {
    color: var(--ink-1);
  }
`;

const controlStyle = css`
  width: 100%;
  padding: 4px 16px 10px;
  line-height: var(--t-field-line);

  &:read-only {
    color: var(--ink-2);
  }
`;

export const Input = styled.input`
  ${controlStyle}
  min-width: 0;
  border: 0;
  border-radius: 0;
  background: none;
  color: inherit;
  caret-color: var(--signal);
  caret-shape: block;

  /* the frame of the field shows the focus */
  &:focus-visible {
    outline: none;
  }
`;

/** From three lines to six, and from two to four on a phone. */
export const LongInput = styled(TextArea)`
  ${controlStyle}
  min-height: calc(3 * var(--t-field-line) + 14px);
  max-height: calc(6 * var(--t-field-line) + 14px);
  overflow-y: auto;
  scroll-padding-block: 14px;

  @media ${MEDIA.phone} {
    min-height: calc(2 * var(--t-field-line) + 14px);
    max-height: calc(4 * var(--t-field-line) + 14px);
  }

  ${FIELD_ALONE} {
    min-height: 0;
    max-height: calc(var(--t-field-line) + 14px);
  }
`;

export const FieldError = styled.p`
  ${errorStyle}
  grid-column: 1 / -1;
  padding: 0 16px 10px;
  line-height: 1.125rem;
`;
