import type { CSSProperties } from 'react';

import React from 'react';
import { Body, Container, Head, Heading, Hr, Html, Link, Preview, Text } from 'react-email';

const main: CSSProperties = {
  backgroundColor: '#ffffff',
};

const container: CSSProperties = {
  margin: '0 auto',
  paddingLeft: '6px',
  paddingRight: '6px',
};

const text: CSSProperties = {
  color: '#333',
  fontFamily:
    "-apple-system, BlinkMacSystemFont, 'Segoe UI', 'Roboto', 'Oxygen', 'Ubuntu', 'Cantarell', 'Fira Sans', 'Droid Sans', 'Helvetica Neue', sans-serif",
  fontSize: '14px',
  margin: '0',
};

const h1: CSSProperties = {
  ...text,
  fontSize: '24px',
  fontWeight: 'bold',
  margin: '20px 0',
  padding: '0',
  textAlign: 'center',
};

const h2: CSSProperties = {
  ...text,
  fontSize: '20px',
  fontWeight: '500',
  margin: '10px 0',
  padding: '0',
};

const link: CSSProperties = {
  ...text,
  color: '#2754C5',
  textDecoration: 'underline',
};

type NewContactSimpleProps = {
  body: string;
  conversationsLink: string;
  email: string;
  name: string;
};

/**
 * The email that tells the owner of the CV about a message of the contact form. `npm run build`
 * renders it once, with a `{{placeholder}}` in each prop, into `dist/NewContactSimple.html`: the API
 * fills that file (`api/src/controllers/emailController/contactEmail.ts`) and never loads React.
 */
export function NewContactSimple({ body, conversationsLink, email, name }: NewContactSimpleProps) {
  return (
    <Html>
      <Head />
      {/* the text an email client shows in its list: the message itself, and no <title> */}
      <Preview useTitleTag={false}>{body}</Preview>
      <Body style={main}>
        <Container style={container}>
          <Heading as="h1" style={h1}>
            CV Webchat
          </Heading>
          <Heading as="h2" style={h2}>
            <strong>{name}</strong> vous a envoyé un message
          </Heading>
          <Text style={text}>
            Allez voir la conversation:{' '}
            <Link href={conversationsLink} style={link} target="_blank">
              {conversationsLink}
            </Link>
          </Text>
          <Text style={text}>
            Répondre:{' '}
            <Link href={`mailto:${email}`} style={link} target="_blank">
              {email}
            </Link>
          </Text>
          <Hr />
          <Text style={text}>{body}</Text>
          <Text
            style={{
              ...text,
              marginTop: '20px',
              textAlign: 'right',
            }}
          >
            {name}
          </Text>
        </Container>
      </Body>
    </Html>
  );
}

// shown by `npm run dev --workspace email`
NewContactSimple.PreviewProps = {
  body: 'Bonjour,\n\nJe cherche un développeur pour un projet de six mois.\nPouvons-nous en parler cette semaine ?',
  conversationsLink: 'http://localhost:3001?userId="123456"&allConversations=true&incognito=true',
  email: 'john.doe@example.com',
  name: 'John Doe',
} satisfies NewContactSimpleProps;

export default NewContactSimple;
