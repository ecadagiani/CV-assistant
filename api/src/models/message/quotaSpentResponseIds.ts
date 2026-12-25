import { RESPONSE_ID } from '#resources/constants/responseId.ts';

/** The answers of a spent LLM quota: the stored messages have R_FALLBACK from before it had its own id. */
export const QUOTA_SPENT_RESPONSE_IDS: string[] = [RESPONSE_ID.R_FALLBACK, RESPONSE_ID.R_LLM_QUOTA];
