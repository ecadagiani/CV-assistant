import { Resolver } from 'node:dns/promises';
import { z } from 'zod';

import { InvalidEmailAddressError, InvalidEmailFormatError } from './errors.ts';

const emailFormat = z.email();
/** Gives up after about 4 seconds, where the default waits more than 20 for a DNS server that does not answer. */
const dns = new Resolver({ timeout: 1000, tries: 2 });

/** @throws {InvalidEmailFormatError | InvalidEmailAddressError} When no email can be sent to the address. */
export async function checkEmailAddress(email: string): Promise<void> {
  if (!emailFormat.safeParse(email).success) throw new InvalidEmailFormatError();
  if (!(await hasMailServer(email))) throw new InvalidEmailAddressError();
}

async function hasMailServer(email: string): Promise<boolean> {
  const domain = email.slice(email.lastIndexOf('@') + 1);
  try {
    const servers = await dns.resolveMx(domain);
    // a domain that accepts no email declares one server without a name (RFC 7505)
    return servers.some(({ exchange }) => exchange !== '');
  } catch {
    return false;
  }
}
