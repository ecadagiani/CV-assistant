import type { CSSProperties } from 'react';

import { decode } from 'he';
import React from 'react';
import { Body, Container, Head, Heading, Hr, Html, Link, Preview, Text } from 'react-email';

import { FRONT_URL } from '../../config/index.ts';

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
  email: string | undefined;
  /** The conversations of the visitor: sent with the email data, not shown yet. */
  messages?: undefined | unknown[];
  name: string | undefined;
  userId: string;
};

export function NewContactSimple({ body, email, name, userId }: NewContactSimpleProps) {
  const conversationsLink = `${FRONT_URL}?userId="${userId}"&allConversations=true&incognito=true`;
  return (
    <Html>
      <Head />
      {/* no <title>: React 18 leaves it outside <head>. Preview cuts the text itself */}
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
            <Link href={`mailto:${String(email)}`} style={link} target="_blank">
              {email}
            </Link>
          </Text>
          <Hr />
          <Text style={text}>{decode(body)}</Text>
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

NewContactSimple.PreviewProps = {
  body: 'On vous met une dague sous le cou et on traverse le camp en gueulant &quot;bougez-pas, bougez-pas ou un bute le roi&quot;. S&#39;il y a un autre qui groupe qui arrive par là on est marron des deux côtés. Faut faire un feu en forme de cercle autour d&#39;eux, comme ça ils se suicident, pendant que nous on fait le tour, et on lance de la caillasse de l&#39;autre côté pour brouiller.',
  email: 'test@test.com',
  messages: [
    {
      _id: '65de3948cbffc4c9123dd765',
      buttons: [
        {
          _id: '65de3948cbffc4c9123dd769',
          payload: 'who_is_eden',
          text: 'Qui est Eden ?',
        },
        {
          _id: '65de3948cbffc4c9123dd76a',
          payload: 'experience',
          text: 'Quelles sont ses experiences ?',
        },
        {
          _id: '65de3948cbffc4c9123dd76b',
          payload: 'skills',
          text: 'Donne moi ses compétences',
        },
      ],
      createdAt: '2024-02-27T19:34:32.966Z',
      input: {
        type: 'DEFAULT',
      },
      language: 'fr',
      responses: [
        {
          _id: '65de3948cbffc4c9123dd766',
          content:
            "Bonjour ! 👋 Je suis l'assistant virtuel de Eden CADAGIANI, je suis là pour voir avec vous comment Eden pourrais vous accompagner dans votre projet. Alors, intéressé à en savoir plus sur ses compétences, ses expériences ou peut-être une question particulière ? Il suffit de me demander!",
          type: 'TEXT_RESPONSE',
        },
        {
          _id: '65de3948cbffc4c9123dd767',
          content:
            'Attention ! 🍪 En continuant notre discussion, vous acceptez que j\'enregistre cette conversation et que j\'utilise un cookie pour me rappeler de vous la prochaine fois. Vous voulez en savoir plus ? Consultez ma :intent-link[Politique de Confidentialité]{input="Politique de Confidentialité" payload=privacy_policy autoSend=true} ou les :intent-link[Conditions d\'utilisations]{input="Conditions d\'utilisations" payload=term_of_use autoSend=true}',
          type: 'TEXT_RESPONSE',
        },
        {
          _id: '65de3948cbffc4c9123dd768',
          content:
            'Je tiens également à vous prevenir que je suis toujours en développement, il se peut donc que je ne puisse pas répondre à toutes vos questions. Mais ne vous inquiétez pas, Eden y travaille.',
          type: 'TEXT_RESPONSE',
        },
      ],
      updatedAt: '2024-02-27T19:34:32.966Z',
      userMessage: null,
    },
    {
      _id: '65de394acbffc4c9123dd76d',
      buttons: [
        {
          _id: '65de394bcbffc4c9123dd774',
          payload: 'experience',
          text: 'Quelles sont ses experiences ?',
        },
        {
          _id: '65de394bcbffc4c9123dd775',
          payload: 'degree',
          text: 'Quelles sont ses diplômes ?',
        },
        {
          _id: '65de394bcbffc4c9123dd776',
          payload: 'skills',
          text: 'Donne moi ses compétences',
        },
      ],
      createdAt: '2024-02-27T19:34:34.830Z',
      input: {
        data: {},
        type: 'DEFAULT',
      },
      language: 'fr',
      responses: [
        {
          _id: '65de394bcbffc4c9123dd772',
          content: {
            picture: 'http://localhost:3001/images/profil.jpg',
            pictureAlt: 'Photo de Eden CADAGIANI',
            text: "Eden CADAGIANI est un ingénieur fullstack, passionné par le **développement d'application**, son premier programme remonte à ses 12ans. Il aime particulièrement construire des solutions propres, efficientes et évolutives.\n\nSes langages de prédilections sont plutôt orientés vers le web : `python`, `javascript`, et le `typescript`, avec notamment des technos tel que `React`, `Vue`, `Next`, `Nest`, `Django`, etc. Mais ses competences vont plus loin, :intent-link[n'hésitez pas à me le demander]{input=\"Quelles sont ses compétences ?\" payload=skills}. Ses experiences en tant qu'enseignant lui permettent aussi d'accompagner sereinement des collègues sur une nouvelle technologie ou un nouveau projet.\n\nIl travaille essentiellement en télétravail depuis la région d'Orléans, mais il peut se déplacer si besoin.\n\nEden est le developpeur qu'il vous faut pour votre projet, contactez le !",
          },
          type: 'TEXT_WITH_IMAGE',
        },
        {
          _id: '65de394bcbffc4c9123dd773',
          content:
            'Si vous avez d\'autres questions, ou si vous souhaitez :intent-link[le contacter]{input="Contacter Eden" payload=contact_simple autoSend=true}, n\'hésitez pas à me le demander ! 🚀',
          type: 'TEXT_RESPONSE',
        },
      ],
      updatedAt: '2024-02-27T19:34:35.960Z',
      userMessage: {
        content: {
          payload: 'who_is_eden',
          text: 'Qui est Eden ?',
        },
        intent: {
          action: '',
          defaultResponsePlatforms: [],
          displayName: 'question.who-is-eden',
          endInteraction: false,
          events: [],
          followupIntentInfo: [],
          inputContextNames: [],
          isFallback: false,
          liveAgentHandoff: false,
          messages: [],
          mlDisabled: false,
          name: 'projects/resume-assistant-399211/agent/intents/0cace6e7-ae1f-481b-a360-de0219a71bfb',
          outputContexts: [],
          parameters: [],
          parentFollowupIntentName: '',
          priority: 0,
          resetContexts: false,
          rootFollowupIntentName: '',
          trainingPhrases: [],
          webhookState: 'WEBHOOK_STATE_UNSPECIFIED',
        },
        type: 'DEFAULT',
      },
    },
  ],
  name: 'John Doe',
  userId: '123456',
} satisfies NewContactSimpleProps;

export default NewContactSimple;
