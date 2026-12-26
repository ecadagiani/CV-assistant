/**
 * Why a message of the contact form was not sent. The chat stores the name of the error in the message, and chooses its
 * answer from it.
 */

export class InvalidEmailFormatError extends Error {
  override readonly name = 'InvalidEmailFormatError';
}

/** The address is well formed, but its domain receives no email. */
export class InvalidEmailAddressError extends Error {
  override readonly name = 'InvalidEmailAddressError';
}

/** The API already sends as many emails as it may. */
export class TooManyEmailsError extends Error {
  override readonly name = 'TooManyEmailsError';
}

/** The visitor has just sent another message with the contact form. */
export class TooManyContactsError extends Error {
  override readonly name = 'TooManyContactsError';
}
