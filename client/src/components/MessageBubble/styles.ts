import styled from 'styled-components';

import { DateContainer } from 'src/components/DateMessagePopover/styles';

export const BubbleContainer = styled.div<{ $isOwn?: boolean | undefined }>`
  position: relative;
  color: ${({ $isOwn }) => ($isOwn ? 'var(--ink-2)' : 'var(--ink)')};
  font-weight: ${({ $isOwn }) => ($isOwn ? 700 : 400)};

  ${DateContainer} {
    left: 0;
  }
`;

export const Bubble = styled.div`
  overflow-wrap: break-word;

  pre,
  code {
    overflow: hidden;
  }
`;
