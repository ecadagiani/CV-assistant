import { describe, expect, it } from 'vitest';

import { COMPANY_ENTITY } from '#resources/constants/entity.js';
import { RESPONSE_ID } from '#resources/constants/responseId.js';
import { RESPONSE_DATA } from '#resources/constants/responsesData.js';

describe('#resources alias', () => {
  it('resolves to the public fixtures in tests', () => {
    expect(Object.keys(COMPANY_ENTITY.values)).toStrictEqual(['acme_robotics', 'globex', 'initech_school']);
  });

  it('defines a response for every response id', () => {
    const withoutData = Object.values(RESPONSE_ID).filter(
      (id) => id !== RESPONSE_ID.R_EMPTY && id !== RESPONSE_ID.R_LLM && !(id in RESPONSE_DATA),
    );
    expect(withoutData).toStrictEqual([]);
  });
});
