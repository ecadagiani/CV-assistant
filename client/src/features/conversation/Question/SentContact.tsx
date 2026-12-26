import { unescapeHtml } from 'src/utils/unescapeHtml';

import * as Styled from './styles';

type SentContactProps = {
  body?: string | undefined;
  email?: string | undefined;
  name?: string | undefined;
};

function SentContact({ body = '', email, name }: SentContactProps) {
  return (
    <Styled.SentContact>
      <p>{unescapeHtml([name, email].filter(Boolean).join(', '))}</p>
      <Styled.SentText>{unescapeHtml(body)}</Styled.SentText>
    </Styled.SentContact>
  );
}

export default SentContact;
