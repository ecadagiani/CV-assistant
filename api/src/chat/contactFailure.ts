import { RESPONSE_ID } from '#resources/constants/responseId.ts';

import type { ChatMessage } from './types.ts';

import {
  InvalidEmailAddressError,
  InvalidEmailFormatError,
  TooManyContactsError,
  TooManyEmailsError,
} from '../controllers/emailController/errors.ts';

/** What tells the visitor that their contact message was not sent. */
type ContactFailure = {
  /** The field of the form to correct. */
  refusedField?: 'email';
  responseId: string;
};

const FAILURE_BY_ERROR: Record<string, ContactFailure> = {
  [InvalidEmailAddressError.name]: {
    refusedField: 'email',
    responseId: RESPONSE_ID.R_CONTACT_SIMPLE_EMAIL_ADDRESS_INVALID,
  },
  [InvalidEmailFormatError.name]: {
    refusedField: 'email',
    responseId: RESPONSE_ID.R_CONTACT_SIMPLE_EMAIL_FORMAT_INVALID,
  },
  [TooManyContactsError.name]: { responseId: RESPONSE_ID.R_TOO_MANY_CONTACT_SIMPLE_BY_USER },
  [TooManyEmailsError.name]: { responseId: RESPONSE_ID.R_TOO_MANY_EMAIL_SENDED_AT_TIME },
};

/** The failure that `sendContactMessage` recorded in the message, if any. */
export function findContactFailure({ error }: ChatMessage): ContactFailure | undefined {
  return error?.name ? (FAILURE_BY_ERROR[error.name] ?? { responseId: RESPONSE_ID.R_ERROR }) : undefined;
}
