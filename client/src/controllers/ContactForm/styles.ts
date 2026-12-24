import styled from 'styled-components';

import { Notice } from 'src/controllers/Notices/styles';
import { MEDIA } from 'src/styles/breakpoints';
import { DISABLED, disabledColors, ENABLED, fullColors } from 'src/styles/controls';
import { underline } from 'src/styles/link';
import { stillBox } from 'src/styles/still';

import { errorStyle, FIELD_ALONE } from './fieldStyles';

/** Never as high as the page: it leaves the top line, and its fields scroll between its title and its buttons. */
export const Form = styled.form`
  --notice-space: 0px;

  display: flex;
  flex-direction: column;
  max-height: calc(100cqh - var(--bar) - var(--foot-bottom) - var(--notice-space));
  border: 1px solid var(--ink-1);
  background: var(--panel);
  color: var(--ink-1);

  ${Notice}:not(:empty) ~ & {
    --notice-space: var(--target);
  }

  ${FIELD_ALONE} {
    max-height: calc(100cqh - 2px);
    margin-bottom: -6px;
  }
`;

export const Title = styled.h2`
  flex: none;
  padding: 12px 16px;
  border-bottom: 1px solid var(--rule);
  font-size: var(--t-body);
  font-weight: 700;
  line-height: 1.5rem;

  @media ${MEDIA.phone} {
    padding-block: 8px;
  }

  /* the fields need its room */
  @container page (height < 20rem) {
    display: none;
  }
`;

/** One pixel over the border of the form on each side, where the frame of a field is drawn. */
export const Fields = styled.div`
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  min-height: 0;
  margin: -1px;
  padding: 1px;
  overflow-y: auto;
  overscroll-behavior: contain;
  scrollbar-width: thin;
  ${stillBox()}

  @media ${MEDIA.phone} {
    grid-template-columns: minmax(0, 1fr);
  }

  ${FIELD_ALONE} {
    grid-template-columns: minmax(0, 1fr);
  }
`;

export const Failure = styled.p`
  ${errorStyle}
  flex: none;
  padding: 10px 16px;
  border-bottom: 1px solid var(--rule);
  line-height: var(--t-small-line);
`;

export const Buttons = styled.div`
  display: flex;
  flex: none;
  align-items: center;
  justify-content: flex-end;

  /* the waiting cells */
  > [aria-hidden] {
    margin-inline-end: 20px;
  }

  ${FIELD_ALONE} {
    display: none;
  }
`;

const Button = styled.button`
  min-height: calc(var(--bar) - 2px);
  padding: 0 20px;
  color: var(--ink-1);

  &:focus-visible {
    outline-offset: -4px;
  }

  &${DISABLED} {
    ${disabledColors}
    cursor: default;
  }
`;

export const CancelButton = styled(Button)`
  @media (hover: hover) {
    &${ENABLED}:hover {
      ${underline}
    }
  }
`;

export const SendButton = styled(Button)`
  &${ENABLED} {
    ${fullColors}
  }

  &${DISABLED} {
    border-inline-start: 1px solid var(--rule);
  }
`;
