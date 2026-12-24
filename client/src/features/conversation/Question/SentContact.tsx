import { unescapeHtml } from 'src/utils/unescapeHtml';

import * as Styled from './styles';

type SentContactProps = {
  body?: string | undefined;
  email?: string | undefined;
  name?: string | undefined;
};

/** What the visitor wrote in the contact form. */
function SentContact({ body = '', email, name }: SentContactProps) {
  return (
    <Styled.Sent>
      <p>{unescapeHtml([name, email].filter(Boolean).join(', '))}</p>
      <Styled.SentText>{unescapeHtml(body)}</Styled.SentText>
    </Styled.Sent>
  );
}

export default SentContact;
