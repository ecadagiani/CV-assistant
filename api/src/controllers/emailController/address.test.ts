import { describe, expect, it, vi } from 'vitest';

import { checkEmailAddress } from './address.ts';

const { resolveMx } = vi.hoisted(() => ({ resolveMx: vi.fn() }));
vi.mock('node:dns/promises', () => ({
  Resolver: class {
    resolveMx = resolveMx;
  },
}));

describe('checkEmailAddress', () => {
  it.each(['sam@example.test', "o'neil@example.test"])(
    'should accept %s when its domain has a mail server',
    async (email) => {
      resolveMx.mockResolvedValue([{ exchange: 'mail.example.test', priority: 10 }]);

      await expect(checkEmailAddress(email)).resolves.toBeUndefined();
      expect(resolveMx).toHaveBeenCalledExactlyOnceWith('example.test');
    },
  );

  it.each(['', 'not-an-email', 'sam@', '@example.test', 'sam@example', 'a b@example.test'])(
    'should refuse "%s" as malformed, without a DNS query',
    async (email) => {
      await expect(checkEmailAddress(email)).rejects.toMatchObject({ name: 'InvalidEmailFormatError' });
      expect(resolveMx).not.toHaveBeenCalled();
    },
  );

  it.each([
    ['has no mail server', []],
    ['declares that it accepts no email', [{ exchange: '', priority: 0 }]],
  ])('should refuse an address whose domain %s', async (_case, servers) => {
    resolveMx.mockResolvedValue(servers);

    await expect(checkEmailAddress('sam@example.test')).rejects.toMatchObject({ name: 'InvalidEmailAddressError' });
  });

  it('should refuse an address when the DNS query fails', async () => {
    resolveMx.mockRejectedValue(new Error('queryMx ENOTFOUND'));

    await expect(checkEmailAddress('sam@example.test')).rejects.toMatchObject({ name: 'InvalidEmailAddressError' });
  });
});
