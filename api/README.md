# API

The server of the chat: Express, Socket.IO, MongoDB, Redis. Node.js 24 runs its TypeScript without a build.

- [Layers](#layers)
- [From a message to its answer](#from-a-message-to-its-answer)
- [When the LLM answers](#when-the-llm-answers)
- [What is stored where](#what-is-stored-where)
- [The content: `resources`](#the-content-resources)
- [Dialogflow](#dialogflow)
- [Sync the knowledge base](#sync-the-knowledge-base)

## Layers

```
index.ts
src/startup/       builds the app, connects the databases, then inserts what they lack
src/chat/          the conversation, over Socket.IO
src/routes/        the HTTP routes: the start of a conversation, the admin, the LLM
src/controllers/   one subject each: llm, nlu, responses, email, settings, admin, ip…
src/models/        the Mongoose models
src/infra/         MongoDB, Redis, i18n and the rate limiters
src/utils/
```

A folder imports only the layers below it ([.eslint/api.js](../.eslint/api.js)).

## From a message to its answer

A visitor opens the page: `POST /api/start` creates or finds their conversation, then the page opens a socket ([src/chat/index.ts](src/chat/index.ts)). Two events follow, and each one runs a chain of steps, listed in [src/chat/chains.ts](src/chat/chains.ts):

| Event              | What runs                                                                                                            |
| ------------------ | -------------------------------------------------------------------------------------------------------------------- |
| `send_init`        | [greet.ts](src/chat/greet.ts), then `GREETING_CHAIN`                                                                 |
| `send_userMessage` | [reply.ts](src/chat/reply.ts): limits, bans, answers written in another tab, validation, storage, then `REPLY_CHAIN` |

A step is a function `(context, next)`, as in Koa. It reads the message, completes it, and calls `next`:

| Step                 | Reads                                                                                                                                        | Writes on the message                                                                                                                                   |
| -------------------- | -------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `setGreetingFlags`   | the previous messages, the conversations of the user                                                                                         | `isInitiate`, `isNewUser`, `isNewConversation`, `isLongTimeNoSee`                                                                                       |
| `askForPatience`     | the time that passes, `language`                                                                                                             |                                                                                                                                                         |
| `detectIntent`       | `userMessage`, `language`                                                                                                                    | `intent`, `parameters`, `detectedLanguage`, `isDifferentLanguage`, `isSupportedLanguage`                                                                |
| `setQuestionId`      | `userMessage`, `intent`, `parameters`                                                                                                        | `questionId`                                                                                                                                            |
| `changeLanguage`     | `userMessage`, `intent`, `parameters`, `language`, `detectedLanguage`, `isDifferentLanguage`                                                 | `language`, `languageSource`                                                                                                                            |
| `sendContactMessage` | `userMessage`                                                                                                                                | `error`, when the email could not be sent                                                                                                               |
| `setResponseId`      | `userMessage`, `intent`, `parameters`, `language`, `isSupportedLanguage`, `error`; for a greeting, `isNewConversation` and `isLongTimeNoSee` | `responseId`                                                                                                                                            |
| `setResponses`       | `responseId`, `language`, the company named in `userMessage` or `parameters`                                                                 | `responses`                                                                                                                                             |
| `answerWithLlm`      | `responseId`, `userMessage`, `language`, `detectedLanguage`, the previous messages                                                           | `responseId`, `responses`, `generated`, `toolCalls`, `knowledges`, `semanticCache`, `semanticCacheCreated`, `model`, `modelSize`, `tokens`, `repliedAt` |
| `setInput`           | `responseId`, `questionId`, `error`, `userMessage`, `toolCalls`, the previous message                                                        | `input`                                                                                                                                                 |
| `setButtons`         | `responseId`, `questionId`, `input`, `toolCalls`, `isInitiate`, the previous messages                                                        | `buttons`                                                                                                                                               |
| `sendResponse`       | the complete answer                                                                                                                          | `repliedAt`, then sends and saves                                                                                                                       |

A step that throws stops the chain, and the visitor gets the text of an error ([answerWithError.ts](src/chat/answerWithError.ts)). What the LLM had already written stays above it, on the page and in MongoDB.

A failure of Dialogflow does not stop the chain: `detectIntent` logs it and goes on without an intent, so `answerWithLlm` takes the typed questions, even those that have a prepared answer. The buttons, and the few texts recognized without Dialogflow (`findStaticIntent`), keep theirs.

## When the LLM answers

[answerWithLlm](src/chat/middlewares/answerWithLlm/index.ts) runs when no prepared answer fits:

1. **Quota.** The first questions of a visitor go to the large model, the next ones to the slim one, then a text says that the limit is reached.
2. **Semantic cache.** The question is embedded. If a close one was already answered, and the answer approved in the admin, it is sent again.
3. **Knowledge base.** The same embedding finds the closest entries, which go into the prompt.
4. **Stream.** The text is sent as it is written. The model can call tools: search the knowledge base again, show a layout, propose the next questions.
5. **Timeout.** If the first text takes too long, a prepared answer replaces it.

`LLM_LARGE_MODEL`, `LLM_SLIM_MODEL` and `LLM_EMBEDDING_MODEL` name a model as `provider:model`. The three providers share one interface, in [llmController/providers/](src/controllers/llmController/providers).

## What is stored where

| Where   | What                                                                                                                                                                                                   |
| ------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| MongoDB | the users, their conversations and messages, the knowledge base, the semantic cache, the quotas, the bans and the settings                                                                             |
| Redis   | the vectors of the knowledge base and of the cached questions, one index for each embedding model. It holds nothing else, and can be rebuilt from the admin                                            |
| Memory  | the conversation of each connected page, the settings for one hour, the bans for 30 seconds, the sessions of the admin and the rate limits. A restart empties them, and one process runs in production |

Some words of the code:

- a **message** is one exchange: what the visitor sent, and what the assistant answered;
- an answer is made of **responses**: texts, and the blocks of a **layout**, which shows what a text cannot (the skills, the timeline, the PDF, the contact form…);
- a **question id** (`Q_SKILLS`) names what was asked, a **response id** (`R_SKILLS`) the whole answer that was chosen;
- an **intent** is what Dialogflow recognizes in a text, a **payload** what a button sends;
- a **knowledge entry** is one text of the base that the LLM reads;
- a **semantic cache** is one entry: a question, the close ones that led to it, and its answer in each language.

## The content: `resources`

The texts, the images, the intents and the knowledge base live in `api/resources`, a private submodule. [resources.fixtures](resources.fixtures) is a complete example with fictional content, which the tests use: copy it to run the project without my resume. [src/resourceShapes.ts](src/resourceShapes.ts) types each file.

```bash
cp -r api/resources.fixtures/. api/resources
npm run typecheck:resources --workspace api
```

To make the site yours, write your own resume in this copy, then change three more things:

- my name and my domain, which are in the code: `git grep -e Eden -e cadagiani`;
- `EMAIL_ADDRESS` in `.env`, the address that receives the contact form: without it, your visitors write to me;
- the prompt of the LLM, which is the `LLM_PROMPT` setting of the admin.

## Dialogflow

The agent holds the intents, and [resources.fixtures/NLU/](resources.fixtures/NLU) shows how each one is written here. The API needs a service account that can detect intents: put its JSON key in `api/credentials/` and its path in `GOOGLE_APPLICATION_CREDENTIALS`.

The scripts that write in the agent need your own login (`gcloud auth application-default login`). They change the project named in [scripts/dialogflowAgent.ts](scripts/dialogflowAgent.ts), which is mine, not the one of `.env`: put yours there first.

| Script (`npm run … --workspace api`) | What it does                                        |
| ------------------------------------ | --------------------------------------------------- |
| `script:create-intent`               | creates an intent from its `NLU/` file              |
| `script:add-intent-phrases`          | adds the training phrases that the agent lacks      |
| `script:sync-entity`                 | makes an entity type match its file                 |
| `script:delete-intents`              | deletes the intents whose name starts with a prefix |

## Read the data from a script

With `ADMIN_READ_KEY` in `.env`, of 32 characters or more, a script reads what the admin shows, without a login:

```bash
curl -H "Authorization: Bearer $ADMIN_READ_KEY" "$API_URL/api/admin/conversations?filters.updatedAt.from=2026-12-01&perPage=100"
```

The key opens every `GET` under `/api/admin`, and no write. It does not show the `secret` of a user, which would let its holder write in their chat. The answers hold the IP addresses and the messages of the contact form: keep the key as you keep the password. To revoke it, change it in `.env` and recreate the container of the API: a restart keeps the old one.

## Sync the knowledge base

At startup, the API only inserts the new keys of `resources/LLM/knowledges.json`. To make a running API match the file, with the texts that changed and without the keys that left:

```bash
API_URL='https://example.com'
ADMIN_USER='admin'
curl -u "$ADMIN_USER" -H 'Content-Type: application/json' \
  -d @<(jq '{knowledges: ., updateIfTextChanged: true, deleteMissing: true}' api/resources/LLM/knowledges.json) \
  "$API_URL/api/llm/populate_knowledges"
```

curl asks for the password, which stays out of the history of the shell. The answer counts what was created, updated and deleted. `deleteSkipped: true` means that an entry failed, so nothing was deleted: run the command again.
