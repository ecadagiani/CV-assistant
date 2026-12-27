/** What the environment sets, with the defaults. A variable without a default is undefined when it is not set. */
import type { Language } from '@cv-assistant/contract/constants.ts';

/* eslint-disable @typescript-eslint/prefer-nullish-coalescing -- an empty variable takes the default too */

export const PORT = 3000;
export const IS_PRODUCTION = process.env['ENVIRONMENT'] === 'PRODUCTION';
export const { ADMIN_PASSWORD, ADMIN_READ_KEY, ADMIN_USER, API_URL } = process.env;
export const FRONT_URL = process.env['FRONT_URL'] || 'https://ecadagiani.fr';

/** The CV content, from the `api` folder, where the API runs: the private submodule, or the fixtures in the tests. */
export const RESOURCES_DIR = process.env['RESOURCES_DIR'] || 'resources';
/** The language of a text asked for without a language. */
export const DEFAULT_LANGUAGE = 'en' satisfies Language;

export const { DB_HOST, DB_NAME, DB_PASSWORD, DB_PORT, DB_USERNAME } = process.env;
/** Above this size, the nightly clean also deletes data less than a year old. */
export const MAX_DB_SIZE_GB = Number(process.env['MAX_DB_SIZE_GB'] || 10);

export const { REDIS_HOST, REDIS_PASSWORD, REDIS_PORT } = process.env;

/** Both the sender and the recipient of the emails. */
export const EMAIL_ADDRESS = process.env['EMAIL_ADDRESS'] || 'e.cadagiani@gmail.com';
export const { EMAIL_APP_PASSWORD, EMAIL_APP_USER } = process.env;

export const { DIALOGFLOW_ENVIRONMENT_ID, DIALOGFLOW_PROJECT_ID } = process.env;
export const { ANTHROPIC_API_KEY, OPENAI_API_KEY, OPENROUTER_API_KEY } = process.env;
export const { AWS_CLOUDWATCH_GROUP, AWS_CLOUDWATCH_STREAM } = process.env;
export const { IPDATA_API_KEY } = process.env;
