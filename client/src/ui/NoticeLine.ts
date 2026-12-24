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

/** The line above the input, which takes no room while it is empty. */
const NoticeLine = styled.div`
  ${lineStyle}
  min-height: var(--target);
  color: var(--ink-1);
  font-size: var(--t-ui);
  line-height: var(--t-ui-line);

  &:empty {
    min-height: 0;
  }

  /* over the welcome, which must not move: its text fades out behind the notice (see Conversation) */
  [data-arrival] & {
    ${overTextStyle}
  }

  /* a phone held sideways has only room for the input once its keyboard is open */
  @container page (height < 8rem) {
    ${overTextStyle}
  }
`;

export default NoticeLine;
