/**
 * Messages as the API sends them, at least one per response type: a snapshot of what the API built from its
 * fictional resources (`api/resources.fixtures`), with the keys the client does not read (`entityCompany`,
 * `categories`, `entityTechnologies`).
 */
import { SKILLS_MESSAGE, TIMELINE_MESSAGE } from './timelinePayloads.ts';

export const SERVER_MESSAGES = {
  EVENT: {
    content: {
      captures: ['http://localhost:3000/images/placeholder.png'],
      categories: ['company'],
      end: '2022-02-01T00:00:00.000Z',
      entityCompany: 'acme_robotics',
      entityTechnologies: ['javascript', 'python'],
      icon: 'http://localhost:3000/images/icons/acme.png',
      iconAlt: "Icône d'entreprise",
      id: 'acme_robotics_job',
      skills: [
        {
          icon: 'http://localhost:3000/images/icons/javascript.png',
          id: 'javascript',
          name: 'JavaScript',
          usageRatio: 0.7,
        },
        {
          icon: 'http://localhost:3000/images/icons/python.png',
          id: 'python',
          name: 'Python',
          usageRatio: 0.3,
        },
      ],
      start: '2018-09-01T00:00:00.000Z',
      summarizedText: 'Robots fictifs.',
      text: 'Robin a construit des tableaux de bord fictifs pour robots.',
      timelinePosition: 1,
      title: 'Acme Robotics',
      withEventDetail: true,
      withSkillsDetails: true,
    },
    date: '2026-12-07T10:00:00.000Z',
    id: 'event',
    type: 'EVENT',
  },
  FILE: {
    content: {
      fileType: 'pdf',
      name: 'resume.pdf',
      url: 'http://localhost:3000/documents/resume.pdf',
    },
    date: '2026-12-07T10:00:00.000Z',
    id: 'file',
    type: 'FILE',
  },
  IMAGE: {
    content: {
      alt: 'A placeholder image standing in for a programming joke',
      height: 1,
      id: 'placeholder_joke',
      src: 'http://localhost:3000/images/placeholder.png',
      width: 1,
    },
    date: '2026-12-07T10:00:00.000Z',
    id: 'image',
    noScroll: true,
    type: 'IMAGE',
  },
  LLM_RESPONSE: {
    content: {
      isVerified: false,
      text: 'Robin a travaillé chez Acme Robotics.',
    },
    date: '2026-12-07T10:00:00.000Z',
    id: 'llm_response',
    type: 'LLM_RESPONSE',
  },
  RESTART: {
    date: '2026-12-07T10:00:00.000Z',
    id: 'restart',
    type: 'RESTART',
  },
  SKILLS: SKILLS_MESSAGE,
  TEXT_RESPONSE: {
    content: 'Robin Example construit des logiciels fictifs.',
    date: '2026-12-07T10:00:00.000Z',
    id: 'text_response',
    type: 'TEXT_RESPONSE',
  },
  TEXT_RESPONSE_LOCALIZED: {
    content: {
      en: 'Hello, I am the assistant of Robin Example, a fictional developer used for tests.',
      fr: "Bonjour, je suis l'assistant de Robin Example, un développeur fictif utilisé pour les tests.",
    },
    date: '2026-12-07T10:00:00.000Z',
    id: 'text_response_localized',
    type: 'TEXT_RESPONSE',
  },
  TEXT_WITH_IMAGE: {
    content: {
      picture: 'http://localhost:3000/images/placeholder.png',
      pictureAlt: 'Image de remplacement',
      text: 'Robin Example est un développeur fictif.',
    },
    date: '2026-12-07T10:00:00.000Z',
    id: 'text_with_image',
    type: 'TEXT_WITH_IMAGE',
  },
  TIMELINE: TIMELINE_MESSAGE,
  USER_MESSAGE: {
    content: {
      content: {
        text: 'Bonjour',
      },
      language: 'fr',
      type: 'DEFAULT',
    },
    date: '2026-12-07T10:00:00.000Z',
    id: 'user_message',
    isUser: true,
    type: 'USER_MESSAGE',
  },
  USER_MESSAGE_WITHOUT_TYPE: {
    content: {
      content: {},
    },
    date: '2026-12-07T10:00:00.000Z',
    id: 'user_message_without_type',
    isUser: true,
    type: 'USER_MESSAGE',
  },
};

/** The payload of `send_responses` after an error of the API. */
export const ERROR_PAYLOAD = {
  buttons: [
    {
      payload: 'who_is_eden',
      text: {
        en: 'Who is Robin?',
        fr: 'Qui est Robin ?',
      },
    },
    {
      payload: 'experience',
      text: {
        en: 'Experience',
        fr: 'Expérience',
      },
    },
    {
      payload: 'skills',
      text: {
        en: 'Skills',
        fr: 'Compétences',
      },
    },
  ],
  input: {
    data: {},
    type: 'DEFAULT',
  },
  responses: [
    {
      content: 'Une erreur est survenue.',
      date: '2026-12-07T23:03:50.976Z',
      id: 'error_f3bc9e93-494e-4978-b427-a713ccf21fb7',
      type: 'TEXT_RESPONSE',
    },
  ],
};

/** The payload of `send_responses` while the LLM is thinking. */
export const WAITING_PAYLOAD = {
  keepWaiting: true,
  responses: [
    {
      content: 'Je réfléchis...',
      date: '2026-12-07T23:03:50.976Z',
      id: 'waiting_23691604-5a3f-448a-994e-da7a448fb38e',
      noDelay: true,
      type: 'TEXT_RESPONSE',
    },
  ],
};
