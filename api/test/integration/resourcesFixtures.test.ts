/** The resources that the tests read: fictional ones, in place of the private submodule. */
import { describe, expect, it } from 'vitest';

import { COMPANY_ENTITY } from '#resources/constants/entity.ts';
import { RESPONSE_ID } from '#resources/constants/responseId.ts';
import { RESPONSE_DATA } from '#resources/constants/responsesData.ts';

describe('the resources of the tests', () => {
  it('should be the fictional ones', () => {
    expect(COMPANY_ENTITY.values).toHaveProperty('acme_robotics');
  });

  it('should have a prepared answer for every id, but those of the LLM and of an empty answer', () => {
    const withoutAnswer = Object.values(RESPONSE_ID).filter((id) => !(id in RESPONSE_DATA));

    expect(withoutAnswer.sort()).toStrictEqual(['R_EMPTY', 'R_LLM']);
  });
});
