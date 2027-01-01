# Contributing

How to run, check and ship this repository. The [README](README.md) explains what it does and how the code is organized.

- [Run it locally](#run-it-locally)
- [Check a change](#check-a-change)
- [Conventions](#conventions)
- [Dependencies](#dependencies)
- [Private submodules](#private-submodules)
- [Branches, CI and deploy](#branches-ci-and-deploy)
- [Manual test before a release](#manual-test-before-a-release)

## Run it locally

You need Node.js 24 with npm 11.17 or later, and Docker. Real answers also need the key of an LLM provider, and a Dialogflow project ([api/README.md](api/README.md#dialogflow)) for the typed questions to get the prepared answers.

```bash
git clone https://github.com/ecadagiani/cv-assistant.git
cd cv-assistant
npm ci                                            # one install at the root serves every package
cp .env.dist .env                                 # then fill it in
cp -r api/resources.fixtures/. api/resources      # a fictional resume; with access to the real one, npm run pull_submodules instead
npm run dev_api_start                             # the API, MongoDB and Redis, in Docker
npm run dev_client_start                          # http://localhost:3000
npm run dev_admin_start                           # http://localhost:3002/admin/
```

| In `.env`                                                       | What it is                                                                        |
| --------------------------------------------------------------- | --------------------------------------------------------------------------------- |
| `OPENAI_API_KEY`, `ANTHROPIC_API_KEY`, `OPENROUTER_API_KEY`     | one key for each LLM provider that the settings name; the embeddings use OpenAI   |
| `DIALOGFLOW_PROJECT_ID`, `DIALOGFLOW_ENVIRONMENT_ID`            | the Dialogflow agent                                                              |
| `GOOGLE_APPLICATION_CREDENTIALS`                                | the key of its service account, a JSON file placed in `api/credentials/`          |
| `EMAIL_ADDRESS`                                                 | the address that receives the messages of the contact form                        |
| `EMAIL_APP_USER`, `EMAIL_APP_PASSWORD`                          | the Gmail account that sends them                                                 |
| `REDIS_PASSWORD`                                                | any password                                                                      |
| `ADMIN_USER`, `ADMIN_PASSWORD`                                  | the account of the admin; production refuses a password under 16 characters       |
| `ADMIN_READ_KEY`                                                | optional: lets a script read the admin API, see [api/README.md](api/README.md)    |
| `FRONT_URL`, `API_URL`, `NODE_PORT`, `ADMIN_PORT`, `E2E_*_PORT` | the ports; the defaults work, and `FRONT_URL` is also the origin that CORS allows |

After a change of `.env`, recreate the containers with `npm run dev_api_restart`. The other scripts, from the root:

| Script                | What it does                                                               |
| --------------------- | -------------------------------------------------------------------------- |
| `dev_api_logs`        | follows the logs of the API                                                |
| `dev_api_stop`        | stops the containers                                                       |
| `dev_api_reset`       | deletes the data of MongoDB and of Redis, then starts again                |
| `dev_api_reset_mongo` | deletes the data of MongoDB only, then starts again                        |
| `dev_api_build`       | rebuilds the image of the API, needed after a dependency change            |
| `dev_populate_db`     | fills the database with sample conversations                               |
| `dev_ports`           | gives another checkout ports of its own (see below)                        |
| `preprod_start`       | builds the production image and runs it on this computer                   |
| `preprod_ecr_start`   | runs the image tagged as `latest` in ECR (needs access to the AWS account) |

**Two checkouts at once.** `npm run dev_ports -- 3200` rewrites the ports of `.env`: the client on 3200, the API on 3201, the Redis dashboard on 3202, the browser tests of the client on 3203 and 3204, the admin on 3205 and its browser tests on 3206 and 3207. Without a number, it restores the defaults. Each checkout has its own containers and databases, named after its folder.

## Check a change

```bash
npm run check                    # everything the CI checks, except the browser tests
npm run check --workspace api    # one package
npm run format --workspace api   # repairs the format; npx eslint --fix repairs most of the lint
```

| Step          | Tool                                                                                 | Refuses                                                                                                         |
| ------------- | ------------------------------------------------------------------------------------ | --------------------------------------------------------------------------------------------------------------- |
| `format`      | Prettier                                                                             | unformatted code                                                                                                |
| `lint`        | ESLint, configured once in [.eslint/](.eslint)                                       | an import that skips the layers, a cycle, a file over 200 lines, a component that React Compiler cannot compile |
| `lint:css`    | stylelint, on the CSS of styled-components                                           | invalid CSS, and in the client a color, a size, a duration or a z-index that is not a token                     |
| `lint:tokens` | [client/scripts/checkTokens.ts](client/scripts/checkTokens.ts)                       | a design token that is unused, that a mode of the page lacks, or that is too pale to be read                    |
| `knip`        | Knip                                                                                 | files, exports and dependencies that nothing uses                                                               |
| `duplicates`  | jscpd                                                                                | a block of code copied inside a package; tests are left out, because each one shows its whole setup             |
| `typecheck`   | TypeScript 7, with the strictest settings ([tsconfig.base.json](tsconfig.base.json)) | type errors                                                                                                     |
| `test`        | Vitest                                                                               | failing tests                                                                                                   |

**Unit tests** sit next to the code. A test reads from top to bottom without opening another file: literal values, one behavior, a title that starts with "should".

**Integration tests** (`api/test/integration/`) play whole conversations over a real socket, against MongoDB in memory. Dialogflow, the LLM, Redis and the email are faked: no key, no Docker and no network are needed.

**Browser tests** play the production build against a scripted API, with Playwright. They are not part of `npm run check`:

```bash
npx playwright install                       # once
npm run test:e2e --workspace client          # Chromium, Firefox and WebKit
npm run test:e2e --workspace client -- --project=firefox
npm run test:e2e --workspace admin           # Chromium
```

A spec imports `test`, or `testWith` to get a fake API of its own, from `client/e2e/helpers/test.ts`, never from Playwright: its pages have no WebGL2 and show the flat image of the head, because a CI without a graphics card draws it too slowly. The specs of the head itself (`head*.spec.ts`) are left out of the CI. Before you merge a change of `client/` or `contract/`, push it, then run `npm run test_head`: it plays them on your computer and gives the commit the status `Head tests (local)`.

## Conventions

- **Layers.** A folder imports only the layers below it. The zones are in [.eslint/api.js](.eslint/api.js), [.eslint/client.js](.eslint/client.js) and [.eslint/admin.js](.eslint/admin.js). In the client and the admin, a new folder is refused until a zone allows it.
- **Modules.** A module is a file, named after what it holds. It becomes a folder with an `index` only when it needs several files.
- **Exports.** Named, except a React component, which is the default export of its file.
- **Names.** camelCase files and folders, PascalCase for the components. A Jotai atom ends with `State`, or with `Action` when it can only be written.
- **Comments** say what the name cannot: a reason, a unit, a limit, a browser quirk.
- **React.** React Compiler memoizes: no `useMemo`, `useCallback` or `memo`. An effect is a named function, and only synchronizes with something outside React.
- **Order of keys.** ESLint sorts the keys of the objects. Turn `perfectionist/sort-objects` off around an object whose order matters, as in the Mongoose models and the aggregations.
- **TypeScript everywhere.** Node.js runs the `.ts` files of the API as they are, so its imports name the extension. ESLint still needs TypeScript 6, hence the two versions in `package.json`.
- **Emails.** After a change in `email/emails/`, run `npm run build --workspace email` and commit `email/dist/`: the API fills this HTML and never loads React. `npm run dev --workspace email` previews them on http://localhost:3030.

## Dependencies

```bash
npm install <package> --save-exact --workspace client   # what a package ships
npm install <package> --save-dev --save-exact           # a dev tool, always at the root
```

A `devDependency` never goes into a package: `npm ci --omit=dev --workspace api`, which builds the production image, would install it as soon as another package ships it.

The root `.npmrc` protects the installs:

- `ignore-scripts`: no dependency runs a script when it is installed. One that needs it gets an explicit command, like `npx playwright install`.
- `min-release-age`: only versions published at least 14 days ago. For an urgent fix, add `--min-release-age-exclude=<package>` to the command.

Upgrade `@playwright/test` together with the version of its image, named twice in [ci.yaml](.github/workflows/ci.yaml): Playwright finds only the browsers of its own version.

After a change of a `package.json`, of the lockfile or of `Dockerfile.prod`, build the production image, which `npm run check` does not:

```bash
docker build -f Dockerfile.prod --build-arg VITE_API_URL=http://localhost:3000 .
```

## Private submodules

| Folder          | Content                                                                       | Fetch it with             |
| --------------- | ----------------------------------------------------------------------------- | ------------------------- |
| `api/resources` | the real resume: texts, images, knowledge base, prompt                        | `npm run pull_submodules` |
| `docs`          | the notes of the maintainer, never needed by the CI, the image nor the server | `npm run pull_docs`       |

Always fetch a submodule by its path. The checks need neither: they run on [api/resources.fixtures](api/resources.fixtures/README.md), a complete stand-in with fictional content, which is also the example to start from for your own resume ([what else to change](api/README.md#the-content-resources)).

`npm run pull_docs` also installs a git hook that prepares each new `git worktree`: its submodules, its `.env` and its credentials.

## Branches, CI and deploy

- A pull request is squash-merged into `main`, which deploys nothing. The [CI](.github/workflows/ci.yaml) runs the checks and the browser tests, and builds the production image for arm64, all without the private submodules.
- Each job of the CI is cut at 9 minutes, so that a slow run fails instead of hanging. The browser tests run in the official image of Playwright, which holds the browsers and their system packages: on 2026-12-27, installing these packages from Ubuntu's mirror took more than 8 minutes and stopped a deploy.
- Only a push to `prod` deploys: the workflow checks the code again, builds the image, and restarts the server.
- The **Operate the server** workflow, run by hand from the Actions tab, restarts nginx, MongoDB, Redis or the whole stack, stops it, and renews the certificate. A deploy updates `.docker/nginx.conf` on the server but recreates only the API: run this workflow with `restart-nginx` after the deploy to apply the change.
- To go back to a version deployed before, run it with `roll-back` and the full SHA of that commit: each deploy tags its image in ECR with this SHA. It restores the image, which holds the API, the chat and the admin, but not the database, nor what the server reads from its checkout: the documents and images of the resume, `nginx.conf` and the compose file. The next push to `prod` deploys as usual.

## Manual test before a release

1. **Conversation**: say hello, press a suggested reply, follow a link inside an answer, reload the page.
2. **Contact form**: cancel it, enter an address without a domain, then with a domain that does not exist, then send a message.
3. **LLM**: ask something that no prepared answer covers, watch the text arrive and the suggested replies change, ask for a joke and for a photo.
4. **Restart**: start over from the menu, then by typing `/`, and undo.
5. **Languages**: switch between French and English, then ask in Spanish.
6. **Answers with more than text**: turn the cards of the skills with the buttons, the arrow keys and a drag, open an event of the timeline, its pictures and its detail, open the resume in both languages.
