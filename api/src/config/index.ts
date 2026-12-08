/* eslint-disable @typescript-eslint/prefer-nullish-coalescing -- an empty environment variable takes the default too */
export const PORT = 3000;
export const { ENVIRONMENT } = process.env;
export const { NODE_APP_PATH } = process.env;
// folder of the CV resources, relative to the api folder: the private submodule, or resources.fixtures in tests
export const RESOURCES_DIR = process.env['RESOURCES_DIR'] || 'resources';
export const IS_DEBUG = process.env['ENVIRONMENT'] !== 'PRODUCTION';
export const IS_PRODUCTION = process.env['ENVIRONMENT'] === 'PRODUCTION';

export const { API_URL } = process.env;
export const FRONT_URL = process.env['FRONT_URL'] || 'https://ecadagiani.fr';
export const { DB_NAME } = process.env;
export const { DB_USERNAME } = process.env;
export const { DB_PASSWORD } = process.env;
export const { DB_HOST } = process.env;
export const { DB_PORT } = process.env;
export const { DIALOGFLOW_PROJECT_ID } = process.env;
export const { DIALOGFLOW_ENVIRONMENT_ID } = process.env;
export const EMAIL_ADDRESS = 'e.cadagiani@gmail.com';
export const { EMAIL_APP_USER } = process.env;
export const { EMAIL_APP_PASSWORD } = process.env;
export const MAX_DB_SIZE_GB = process.env['MAX_DB_SIZE_GB'] || 10;

export const { ADMIN_USER } = process.env;
export const { ADMIN_PASSWORD } = process.env;
export const { ADMIN_ROOT_PATH } = process.env;

export const SUPPORTED_LANGUAGES = ['en', 'fr'] as const;
export type Language = (typeof SUPPORTED_LANGUAGES)[number];
/** The language of a text asked for without a language. */
export const DEFAULT_LANGUAGE = 'en' satisfies Language;

export const { AWS_CLOUDWATCH_GROUP } = process.env;
export const { AWS_CLOUDWATCH_STREAM } = process.env;

export const { REDIS_HOST } = process.env;
export const { REDIS_PORT } = process.env;
export const { REDIS_PASSWORD } = process.env;

export const { OPENAI_API_KEY } = process.env;
export const { ANTHROPIC_API_KEY } = process.env;
export const { OPENROUTER_API_KEY } = process.env;

export const { IPDATA_API_KEY } = process.env;
