# Resume Assistant

An interactive AI-powered resume chatbot that helps users explore my professional experience, skills, and background in a conversational way.

## Live Demo

Experience the chatbot: [https://ecadagiani.fr](https://ecadagiani.fr?o=github)

## Screenshots

The chat, with the fictional content of its browser tests:

![A question, the cards of skills that answer it, and the head beside them](./.github/assets/frontend.png)

The back-office:

![Admin Dashboard](./.github/assets/backend.png)

## License

This project is licensed under the [Attribution-NonCommercial 4.0 International (CC BY-NC 4.0) License](LICENSE)

## Key Features

- Natural language processing for intuitive interactions
- Multi-language support (English, French)
- Intriguing skill and experience visualization
- NLU and LLM for cost management of responses
- Semantic cache for LLM responses
- RAG for more accurate and up-to-date responses

## Architecture

### Core Components

- **Frontend**: React, Jotai, styled-components, and WebGL2 for [the head](#the-head)
- **Admin**: React and Mantine single-page app (`admin/`), served by the API under `/admin/` and backed by the REST routes `/api/admin`
- **Backend**: Express.js server with Socket.IO
- **Database**: MongoDB for persistence, Redis for caching
- **Infrastructure**: Docker, Google Cloud Platform, AWS
- **AI Layer**:
  - Dialogflow for NLU
  - LLM (OpenAI, Anthropic or OpenRouter) for the questions Dialogflow does not cover, a large model first, then a slim one to save costs
  - RAG system for accurate responses
  - Semantic cache for response optimization

### The head

The head beside the conversation is a 3D mesh seen through a filter of coarse cells, drawn by WebGL2 shaders written for it, without a 3D library. Its engine, `client/src/head/`, knows nothing of the chat. The page says what it is doing (`HeadInput` in `types.ts`: waiting for an answer, showing a layout, where the visitor writes, which text to say), and the engine chooses alone where the head looks, when it turns and how its mouth moves. `controllers/Head` builds this input from the state of the chat, and `components/HeadCanvas` hands it over.

Its code loads after the first text, in a chunk of its own, and the chat works without it. It asks for no frame when nothing moves or when nobody can see it. It stands still for a visitor who froze it or who asks for reduced motion, and on a computer too slow to move it. Without WebGL2, it is a flat image.

To read it, start with `index.ts`, which plays one frame from end to end, then `face/` (what the head does), `rendering/` (how it is drawn) and `mesh/` (its shape). The shader functions written after the work of others are credited in `client/public/licenses.txt`.

## Setup

### Prerequisites

- Node.js 24, with npm >= 11.17 (`npm install -g npm@11` otherwise)
- Docker & Docker Compose
- Dialogflow project
- OpenAI API key

### Local Development

1. Clone the repository

   ```bash
   git clone https://github.com/ecadagiani/resume-assistant.git
   cd resume-assistant
   ```

2. Install dependencies

   ```bash
   npm ci
   ```

   The repository is one npm workspace: this single install at the root serves `api/`, `client/`, `admin/`, `contract/` and `email/`.

3. Create your `.env` file from the template

   ```bash
   cp .env.dist .env
   ```

   Then edit `.env` and fill in your credentials:
   - `OPENAI_API_KEY` — your OpenAI API key
   - `DIALOGFLOW_PROJECT_ID` / `DIALOGFLOW_ENVIRONMENT_ID` — your Dialogflow project settings
   - `GOOGLE_APPLICATION_CREDENTIALS` — path to your GCloud service account JSON key (mounted inside the container at `/home/node/app/credentials/`)
   - `EMAIL_APP_USER` / `EMAIL_APP_PASSWORD` — for the contact form mailer
   - `REDIS_PASSWORD` — pick any password for the local Redis instance

   > **Port configuration (defaults should work out of the box):**
   >
   > The Vite client dev server runs on the port of `FRONT_URL` (default **3000**).
   > The Vite admin dev server runs on `ADMIN_PORT` (default **3002**) and relays `/api` to the API at `API_URL` (`ADMIN_API_TARGET` overrides it), so the admin and its API share one origin, as in production.
   > The API runs inside Docker on port 3000 internally, and is mapped to the host via `NODE_PORT` (default **3001**).
   > `FRONT_URL` must match the client URL (`http://localhost:3000`) — it controls CORS for both Express and Socket.IO.
   > `API_URL` must match the host-mapped API port (`http://localhost:3001`).
   > The Redis dashboard listens on `REDIS_INSIGHT_PORT` (default **8001**).
   >
   > To run a second checkout (a `git worktree`) at the same time, give it other ports: `npm run dev_ports -- 3200` sets the front on 3200, the API on 3201, the Redis dashboard on 3202, the client browser tests on 3203 and 3204, the admin on 3205 and the admin browser tests on 3206 and 3207, by replacing these lines of its `.env`. `npm run dev_ports` alone sets the defaults back. Each checkout has its own Docker Compose project (named after its folder), so its own containers, database and Redis.

4. Start the backend (API + MongoDB + Redis in Docker)

   ```bash
   npm run dev_api_start
   ```

5. Start the frontend and the admin (Vite dev servers, run natively — not in Docker)

   ```bash
   npm run dev_client_start
   npm run dev_admin_start
   ```

6. Open in your browser

   | Service         | URL                            |
   | --------------- | ------------------------------ |
   | Frontend        | http://localhost:3000          |
   | API ping        | http://localhost:3001/api/ping |
   | Admin           | http://localhost:3002/admin/   |
   | Redis dashboard | http://localhost:8001          |

   The admin logs in with `ADMIN_USER` and `ADMIN_PASSWORD` of `.env`. In production, it is served by the API at `/admin/` (https://ecadagiani.fr/admin/), built from `admin/` into the image.

### Other useful scripts

All scripts are run from the repository root with `npm run <script>`:

| Script            | Description                                 |
| ----------------- | ------------------------------------------- |
| `dev_api_logs`    | Follow API container logs                   |
| `dev_api_stop`    | Stop all dev containers                     |
| `dev_api_restart` | Recreate and restart API container          |
| `dev_api_reset`   | Reset everything including database volumes |
| `dev_api_build`   | Rebuild the API Docker image                |
| `dev_populate_db` | Populate the database with seed data        |

> **Note:** After changing `.env` variables, use `npm run dev_api_restart` (not just `docker compose restart`)

### Sync the LLM knowledge base

At startup, the API inserts only the new keys of `api/resources/LLM/knowledges.json`. To make a running API match the file exactly (new keys created, changed texts updated and embedded again, keys missing from the file deleted from MongoDB and from the Redis vector index, and vectors whose knowledge is no longer in MongoDB deleted from Redis), call the admin route. Set `API_URL` to the address of the API and `ADMIN_USER` to the admin account; curl asks for its password, which stays out of the shell history. A wrong password counts in the 5 failed logins that block an IP for 15 minutes.

```bash
API_URL='https://example.com'
ADMIN_USER='admin'
curl -u "$ADMIN_USER" -H 'Content-Type: application/json' \
  -d @<(jq '{knowledges: ., updateIfTextChanged: true, deleteMissing: true}' api/resources/LLM/knowledges.json) \
  "$API_URL/api/llm/populate_knowledges"
```

The answer counts the entries `created`, `updated`, `deleted` and in `errors`, the `deletedOrphanVectors` (knowledges gone from MongoDB whose vectors were still in Redis; one created less than 2 hours ago is kept until the next sync), and the embedding `totalTokens`. `deleteSkipped: true` means an entry failed, so nothing was deleted: run the command again. A vector missing from Redis, or older than the text of MongoDB, is embedded again even when `updated` is 0. `deleteMissing` is optional and false by default, and the route refuses an empty `knowledges` list, so it cannot empty the base.

### Checks: lint, types and tests

```bash
npm ci          # once, at the root: installs the dependencies of every package
npm run check   # format, lint, dead code, duplication, types and tests of every package
```

`npm run check --workspace api` (or `npm run check` in `api/`) checks one package. Each package runs, in order:

| Script                          | Tool                                                                                            | What fails                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                  |
| ------------------------------- | ----------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `format:check` (`format` fixes) | Prettier, config in `.prettierrc.json`                                                          | unformatted code                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                            |
| `lint`                          | ESLint 9, one config for every package: `eslint.config.js` at the root, its parts in `.eslint/` | import cycles, undeclared dependencies, unsorted imports and keys (perfectionist), file and folder names, nesting over 4, files over 200 lines, security patterns, Node.js (api) or browser (client and admin, `browserslist`) features not supported; in the client and the admin, a component or hook that React Compiler does not optimize (`react-compiler/compiled`), and `useMemo`, `useCallback` or `memo`, since the compiler memoizes; in the client, a color or a font size that is not a token of `client/src/styles/tokens.css` |
| `lint:css` (client and admin)   | Stylelint on the CSS of styled-components, config in `stylelint.config.ts` at the root          | invalid or outdated CSS; in the client, a color, a font size, a duration or a z-index that is not a token                                                                                                                                                                                                                                                                                                                                                                                                                                   |
| `knip`                          | Knip, config in `knip.jsonc` at the root                                                        | unused files and dependencies, dependencies imported but not declared (unused exports are only listed). An unused dev tool of the root is reported only by `npm run knip` at the root, which `npm run check` at the root and the `API` job of the CI run                                                                                                                                                                                                                                                                                    |
| `duplicates`                    | jscpd                                                                                           | duplicated code over 5% (api) or 3% (client and admin)                                                                                                                                                                                                                                                                                                                                                                                                                                                                                      |
| `typecheck`, `test`             | TypeScript 7, Vitest                                                                            | type errors, failing tests                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                  |

At the root, `npm run check` then runs `check:tools`, which checks the format, the lint, the types and the tests of the shared config of the root (the `*.config.js` and `*.config.ts` files of the root, and `.eslint/`), and `knip`.

- **Browser tests (client and admin).** `npm run test:e2e` in `client/` plays the chat in Chromium, Firefox and WebKit with Playwright, or in one of them with `-- --project=firefox`: the production build of the client against a scripted fake API (`client/e2e/fakeApi.ts`). Four files run at once, two in the CI, each worker with a build and a fake API of its own, on ports 3100 and 3101 for the first one and 5000 higher for each of the others (`client/e2e/ports.ts`). A spec imports `test` from `client/e2e/test.ts` or `testWith.ts`, never from Playwright: its pages have no WebGL2 and show the flat image of the head, since without a graphics card the processor draws the head too slowly. The specs of the head (`head*.spec.ts`) ask for WebGL2 with `test.use({ hasWebgl2: true })`, and the CI leaves them out: before merging a pull request that changes `client/` or `contract/`, push it, then run `npm run test_head` at the root. It plays them on your computer, and gives the commit the status `Head tests (local)` (it needs the GitHub CLI, signed in). `accessibility.spec.ts` checks each state of the page with axe, in both themes. Run `npx playwright install` once before the first run. They are not part of `npm run check`; the CI runs them beside it, in two jobs for each browser, and its `Client` job passes when all of these have passed. `npm run test:e2e` in `admin/` does the same for the admin, in Chromium, against a scripted fake API behind the proxy of `vite preview`, on ports 3102 and 3103; the `Admin` job runs them.
- **Naming.** Files and folders in camelCase; React components in PascalCase `.tsx` files, and in the client each component or controller is a PascalCase folder with `index.tsx` and `styles.ts`. In `api/src`, each module (middleware, controller, model, util, route) is a camelCase folder with `index.ts` and its unit tests in `index.test.ts`, and a large module splits into camelCase files beside its `index.ts` (as `routes/adminRoute/`); `src/constants.ts` stays a file because the resources submodule imports it. `api/src` groups them by role (`startup/`, `chat/`, `routes/`, `controllers/`, `models/`, `infra/`, `utils/`, `config/`), and a folder imports only the layers below it: the order and its zones are in `.eslint/api.js` (`import-x/no-restricted-paths`). Integration tests of the api are in `api/test/`. In `client/src`, `controllers/` connect the views to the chat, `chat/` holds the chat logic without UI (socket, input focus, scroll, restart), and `components/` are driven by their props only; `hooks/` are generic, and `store/`, `services/`, `constants/` and `utils/` import no React. Each folder imports only the folders below it, and these zones are in `.eslint/client.js` (`import-x/no-restricted-paths`). In the client, unit tests sit next to the code (`*.test.ts`, `*.test.tsx` for components) and their helpers in `client/test/`.
- **Key order that carries meaning.** `perfectionist/sort-objects` is off in the Mongoose models and the aggregation queries, where the order of keys makes the index or the sort. Elsewhere, disable it around an object whose order matters.

- **Private submodules.** `api/resources` holds the real resume content, `docs/` the maintainer's private notes (known bugs, infrastructure). Neither is needed to run the checks; the image build needs only `api/resources`, and neither CI, the image nor the server ever fetches `docs/`, so always fetch a submodule by its path: `npm run pull_submodules` fetches `api/resources`, `npm run pull_docs` fetches `docs/` on its `main` branch, then runs `npm run sync_agent_rules`, which replaces the gitignored agent rules and skills folders of the root (`.claude/rules`, `.cursor/skills`…) with their copies from `docs/`. `pull_docs` also installs `.githooks/post-checkout` in the clone: each new `git worktree add` then fetches both submodules, runs `sync_agent_rules` and copies the root `.env` and `api/credentials` of the main checkout, so a worktree is ready to run Docker and the tests once `npm run dev_ports` has given it its own ports.
- **Without the private submodule.** The tests run on `api/resources.fixtures`, a public stand-in with fictional content (see its `README.md`). No secret, Docker or network service is needed: MongoDB runs in memory, Dialogflow, the LLM, Redis and the email are faked.
- **TypeScript.** All the code is TypeScript with the strictest settings (`tsconfig.base.json`), and ESLint refuses a `.js`, `.jsx`, `.mjs` or `.cjs` file (`check-file/filename-blocklist`). The exceptions are the root `eslint.config.js` and the `.eslint/*.js` files it imports, because ESLint needs an extra loader to read a TypeScript config, and `client/public/theme.js`, which the browser gets as it is, without a build. The API runs its `.ts` files directly with Node.js, which strips the types, so imports name the `.ts` file; the client and the admin are built by Vite. The payloads that the API exchanges with the client and the admin are typed once, in the package `contract/` (`@cv-assistant/contract`, its files in `contract/src/`), which imports nothing, and the client validates what it receives with the zod schemas of `client/src/services/serverSchemas.ts`, the admin with those of `admin/src/services/schemas.ts`. `npm run typecheck` runs TypeScript 7 (alias `typescript-7`, called by its path in the root `node_modules` because the `tsc` command of `node_modules/.bin` is TypeScript 6), while ESLint loads TypeScript 6 through the `typescript` alias, until typescript-eslint supports TypeScript 7. Do not name the TypeScript 7 alias `@typescript/native`: typescript-eslint declares an optional peer dependency of that name, and npm then refuses `npm ci --omit=dev` (seen with npm 10).
- **Branches and deploy.** Pull requests are squash-merged into `main`, which deploys nothing. Once `main` is tested locally, it goes to `prod`: only a push to `prod` runs `.github/workflows/deploy_aws_ec2.yaml`, and the server checks out `prod`.
- **CI.** `.github/workflows/ci.yaml` runs `npm run check` on every pull request, and the production deploy runs it before building. On pull requests, the `Docker` job also builds `Dockerfile.prod` for arm64, with `api/resources.fixtures` in place of the submodule. The image and the CI both run Node 24 and its npm 11.
- **Workspaces.** The root `package.json` declares five npm workspaces, with one `package-lock.json` and one `node_modules` at the root: `api/`, `client/`, `admin/`, `contract/` (the types and constants the three share) and `email/` (the emails, written with React Email). Every dev tool (ESLint and its plugins, TypeScript, Prettier, Vitest, Playwright, Vite, React Email…) is a `devDependency` of the root, declared once; a package lists only its `dependencies`, what it ships. Keep it so: `npm ci --omit=dev --workspace api`, which builds the production image, also installs a `devDependency` of `api/` when another package ships it, so only the root keeps them out. Add a dependency with `npm install <package> --save-exact --workspace <name>`, a dev tool with `npm install <package> --save-dev --save-exact` at the root. ESLint has one config, `eslint.config.js` at the root, which every package's `npm run lint` finds from its own folder: `.eslint/shared.js` holds the rules of all the code, `.eslint/node.js` those of the code run by Node.js (`api/`, `contract/`, `email/`), `.eslint/react.js` those the client and the admin share, and `.eslint/api.js`, `.eslint/client.js` and `.eslint/admin.js` what is specific to one package, each block naming its folder in `files`. `.eslint/clientBans.js` holds what the code of the client never writes: some imports, a memoization, a color outside the tokens. `.eslint/reactCompiler.ts` is our ESLint plugin for React Compiler.
- **Emails.** `email/emails/` holds the React Email templates. `npm run build --workspace email` renders each one once, with a `{{placeholder}}` in each prop, into `email/dist/`, which is committed: the API fills that HTML and never loads React. The build is a Vitest file snapshot, so `npm run check` fails when `email/dist/` is not the render of the source. `npm run dev --workspace email` previews the templates on http://localhost:3030.
- **npm.** The root `.npmrc` disables the install scripts of dependencies (`ignore-scripts`) and resolves only versions published at least 14 days ago (`min-release-age`). `devEngines` in the root `package.json` makes npm 10.9 to 11.16 fail, since npm 10 ignores `min-release-age` and `--min-release-age-exclude` needs npm 11.17; npm older than 10.9 ignores `devEngines` too, hence Node 24. The age is checked when versions are resolved (`npm install <package>`, `npm update`), not by `npm ci` or an install from an existing lockfile. A dependency that needs its install script gets an explicit command instead, like `npx playwright install chromium`. For an urgent fix published less than 14 days ago, pass `--min-release-age-exclude=<package>` to that install.

### Google Cloud Setup

1. Install gcloud CLI (via Homebrew on macOS)
2. Run initial setup:
   ```bash
   gcloud init
   gcloud auth application-default login
   ```
3. Create a service account key following [official documentation](https://cloud.google.com/iam/docs/keys-create-delete#creating)
4. Place the JSON key file in `api/credentials/` (this path is mounted into the Docker container)

### Create resources folder

The `api/resources` folder contains essential configuration files for the chatbot application. This guide explains how to set up the folder structure and create necessary files.

#### Folder Structure

```
api/resources/
├── images/
├── documents/
├── constants/
│   ├── buttons.ts
│   ├── entity.ts
│   ├── intents.ts
│   ├── payloads.ts
│   ├── questionId.ts
│   ├── responseId.ts
│   └── responsesData.ts
├── locales/
│   ├── en/
│   │   ├── button.json
│   │   ├── common.json
│   │   ├── message.json
│   │   ├── skills.json
│   │   └── timeline.json
│   └── fr/
│       ├── button.json
│       ├── common.json
│       ├── message.json
│       ├── skills.json
│       └── timeline.json
```

#### Constants Files

Every file is TypeScript. `api/resources.fixtures/` is a complete fictional example, the one the tests read, and `api/src/resourceShapes.ts` holds the shape that each constant must satisfy (`as const satisfies ...`).

##### 1. `constants/intents.ts`

```typescript
// Define your chatbot intents:
export const INTENTS = {
  WELCOME: 'welcome',
  FALLBACK: 'Default Fallback Intent',
  SUMMARY: 'question.summary',
  // Add more intents
};

// Static intents structure:
export const STATIC_INTENTS = [
  {
    // Intent definition object
    triggers: {
      // Ways to match this intent
      fullEqual: [
        // Array of exact text matches
        'string1',
        'string2',
      ],
      regex: [
        // Array of regex patterns to match
        /pattern1/,
        /pattern2/,
      ],
      firstWord: [
        // Array of words to match at start
        'word1',
        'word2',
      ],
    },
    displayName: 'intent.name', // Intent name to trigger
  },
];
```

##### 2. `constants/payloads.ts`

```typescript
// Define button payloads:
export const PAYLOADS = {
  SUMMARY: 'summary',
  SKILLS: 'skills',
  EXPERIENCE: 'experience',
  // Add more payloads
};
```

##### 3. `constants/questionId.ts`

```typescript
// Map questions to specific IDs:
export const QUESTION_ID = {
  Q_UNKNOWN: 'unknown',
  Q_SUMMARY: 'summary',
  Q_SKILLS: 'skills',
  // Add more question IDs
};

// Map questions to specific IDs and their corresponding intents:
export const QUESTION_ID_MAP = {
  [QUESTION_ID.Q_SUMMARY]: INTENTS.SUMMARY,
  [QUESTION_ID.Q_SKILLS]: INTENTS.SKILLS,
  // Add more mappings
};
```

##### 4. `constants/responseId.ts`

```typescript
// Define response identifiers:
export const RESPONSE_ID = {
  R_UNKNOWN: 'unknown',
  R_SUMMARY: 'summary',
  R_SKILLS: 'skills',
  // Add more response IDs
};

// Map response IDs to question IDs:
export const RESPONSE_ID_MAP = {
  [QUESTION_ID.Q_SUMMARY]: RESPONSE_ID.R_SUMMARY,
  [QUESTION_ID.Q_SKILLS]: RESPONSE_ID.R_SKILLS,
  // Add more mappings
};
```

##### 5. `constants/buttons.ts`

```typescript
// Define button configurations:
export const BUTTONS = {
  SUMMARY: {
    id: 'summary',
    payload: PAYLOADS.SUMMARY,
    translationKey: 'summary',
  },
  // Add more buttons
};
```

##### 6. `constants/responsesData.ts`

Define response templates:

```typescript
/**
 * Response data structure for chat messages
 *
 * Response Types:
 * - TEXT_RESPONSE: Simple text message with content:
 *   - translation: Translation key to use
 *   - multiLingual: If true, shows in multiple languages
 * - RESTART: Restarts the conversation flow
 * - FILE: Sends the CV of `responseCvData.ts`, in the language of the visitor
 * - TIMELINE: Shows timeline events filtered by category
 * - SKILLS: Shows the skills as a deck of cards, one for each category
 *
 * Handler :
 * - COMPANY_EXPERIENCE: Shows experience at specific company
 *
 * Response Object Structure:
 * {
 *   handler: string              // If the response need a specific controller
 *   // OR
 *   responses: [{
 *     type: RESPONSE_TYPE,         // Response type
 *     content?: {                  // Content for the response
 *       translation?: string,      // For TEXT_RESPONSE: Translation key for text
 *       multiLingual?: boolean,    // For TEXT_RESPONSE: If true, shows in multiple languages
 *     }
 *     categories?: string[], // For TIMELINE: Filter events by category (SCHOOL|COMPANY|PROJECT|REWARD|FREELANCE)
 *
 *   }]
 * }
 */

export const RESPONSES_DATA = {
  [RESPONSE_ID.R_SUMMARY]: {
    responses: [
      {
        type: 'TEXT_RESPONSE',
        content: {
          translation: 'summary_response',
        },
      },
    ],
  },
  // Add more responses
};
```

##### 7. `constants/entity.ts`

Define entities for natural language understanding:

```typescript
export const COMPANY_ENTITY = {
  name: ['company'],
  values: {
    company1: { value: 'company1', title: 'Company One' },
    company2: { value: 'company2', title: 'Company Two' },
  },
};
```

#### Locales Files

Create JSON files in both `en` and `fr` folders, with i18next format.

## Glossary

- **User**: Person using the application
- **Conversation**: Collection of messages with timestamp
- **Message**: Contains user input, bot responses, input format, and buttons
- **userMessage**: User input text
- **response**: Bot output text
- **input**: Input format specification
- **buttons**: Available interaction buttons
- **serverResponse**: Socket message format
- **send_userMessage**: Socket event for user messages
- **send_responses**: Socket event for bot responses

## Testing Checklist

1. Basic Interactions
   - Send "hello" message
   - Send "test" message
   - Test button clicks
   - Test intent links

2. Contact Form Testing
   - Test contact form cancellation
   - Test invalid email validation (test@test, test@test.test)
   - Test valid email submission

3. LLM Integration
   - Verify streamed responses and buttons
   - Test response delay and waiting message
   - Verify timeout functionality

4. State Management
   - Test message persistence after page reload
   - Start over, from the menu and by typing `/`, then undo
   - Verify language switching
   - Test multilingual support (French, English, Spanish)

5. Component Testing
   - Turn the cards of the skills (buttons, arrow keys, drag) and press a skill that has another one on its back
   - Open an event of the timeline and a group of short steps
   - Check the experience view: the captures, their viewer and the detail
   - Verify CV display in French and English
   - Ask for a joke and for a photo: the LLM displays them
   - Verify state persistence after page reload
