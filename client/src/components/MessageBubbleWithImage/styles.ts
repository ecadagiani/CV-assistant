import styled from 'styled-components';

import MessageLine from 'src/components/MessageLine';

export const MessageLineWithProfilPics = styled(MessageLine)`
  display: grid;
  gap: var(--gap-block);
`;

export const Image = styled.img`
  object-fit: cover;
  aspect-ratio: 2/3;
  max-width: 12rem;
`;
