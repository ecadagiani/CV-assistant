# CV Assistant

The chatbot resume of Eden Cadagiani, a developer, live on [ecadagiani.fr](https://ecadagiani.fr). A visitor asks about his career in French or in English: prepared answers cover the usual questions, and an LLM that searches a knowledge base answers the rest.

This file is the short version for AI agents. [README.md](README.md) explains the project and its choices, and [CONTRIBUTING.md](CONTRIBUTING.md) how to run, check and ship it.

## Map

Five npm workspaces, all in TypeScript, with one install and one lockfile at the root:

- `api/`: the server, with Express, Socket.IO, MongoDB and Redis. [api/README.md](api/README.md) describes each step of an answer.
- `client/`: the page of the chat, with React 19, and the 3D head. See [client/README.md](client/README.md).
- `admin/`: the back-office, with React 19 and Mantine. See [admin/README.md](admin/README.md).
- `contract/`: the payloads, events and constants that the API, the client and the admin share.
- `email/`: the emails, written with React Email.

The real resume is in `api/resources`, a private submodule that is empty in a public clone. `api/resources.fixtures` replaces it for the checks and the tests. Its content is fictional: do not take it for Eden's career.

## How a message becomes an answer

The page sends the message on a socket, and the server runs it through the chain of steps listed in [api/src/chat/chains.ts](api/src/chat/chains.ts). Dialogflow looks for an intent, which gives a prepared answer. Without one, [answerWithLlm](api/src/chat/middlewares/answerWithLlm/index.ts) checks the quota of the visitor, looks for a close question in the semantic cache, then streams the answer of an LLM that has the closest entries of the knowledge base in its prompt.

To read the code, start with `chains.ts`, then [client/src/chat/connection/conversation.ts](client/src/chat/connection/conversation.ts) for the browser side. The README lists [more entry points](README.md#where-to-start-reading).

## Commands

You need Node.js 24 with npm 11.17 or later. These commands need no `.env`, no key and no Docker:

```bash
npm ci                                                   # at the root, never inside a package
npm run check                                            # format, lint, dead code, duplicates, types and tests
npm run check --workspace api                            # one package
npm test --workspace api -- src/chat/reply.test.ts       # one test file
npx eslint --fix api/src/chat                            # repairs most of the lint
npx playwright install                                   # once, before the browser tests
npm run test:e2e --workspace client -- --project=chromium
```

A change is ready when `npm run check` passes. It leaves out the browser tests: run them too after a change in `client/` or `admin/`.

## Conventions

- A folder imports only the layers below it, as listed in [.eslint/](.eslint). When ESLint refuses an import, move the code instead of turning the rule off.
- Do not write `useMemo`, `useCallback` or `memo`: React Compiler memoizes.
- `eslint --fix` sorts the keys of objects. Where their order matters, turn `perfectionist/sort-objects` off around the object first.
- Change a payload or an event in `contract/`, never in a copy inside a package.
- Unit tests sit next to the code. Each one reads without opening another file: literal values, one behavior, a title that starts with "should".
- Install what a package ships with `--save-exact --workspace <name>`. A dev tool goes to the root with `--save-dev --save-exact`, never into a package, or the production image would install it.
- After a change in `email/emails/`, run `npm run build --workspace email` and commit `email/dist/`, which the API reads.
- The scripts `script:create-intent`, `script:add-intent-phrases`, `script:sync-entity` and `script:delete-intents` of `api/` change a live Dialogflow agent. Do not run them unless you are asked to.
- A push to the `prod` branch deploys the site. Work on a branch and open a pull request to `main`.
