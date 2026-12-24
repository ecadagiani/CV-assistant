import styled, { css } from 'styled-components';

export const lineStyle = css`
  display: flex;
  align-items: center;
  gap: 0 12px;
`;

const overTextStyle = css`
  position: absolute;
  inset: auto var(--inline-end) 100% var(--inline-start);
`;

/** The line above the input. It takes no place while it is empty. */
const NoticeLine = styled.div`
  ${lineStyle}
  min-height: var(--target);
  color: var(--ink-1);
  font-size: var(--t-ui);
  line-height: var(--t-ui-line);

  &:empty {
    min-height: 0;
  }

  /* the name of the welcome does not move: its text fades out above the notice (Conversation) */
  [data-arrival] & {
    ${overTextStyle}
  }

  /* a phone in landscape with its keyboard open has room for the input alone */
  @container page (height < 8rem) {
    ${overTextStyle}
  }
`;

export default NoticeLine;
