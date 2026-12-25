# CV Assistant

A resume you talk to. Ask about my career in your own words, in French or in English: prepared answers cover the usual questions, and an LLM that searches my knowledge base answers the rest.

**[Try it live on ecadagiani.fr](https://ecadagiani.fr?o=github)**

[![The question "What are Eden's skills?", answered by a text and a deck of skill cards, with the 3D head beside them](./.github/assets/frontend.png)](https://ecadagiani.fr?o=github)

## What it does

- **Answers with more than text**: the skills as a deck of cards, the career as a timeline, each experience with its pictures, the resume as a PDF, a contact form inside the chat.
- **Uses the LLM only when it must**: Dialogflow recognizes the usual questions, a semantic cache reuses the answers I have approved, and each visitor has a quota.
- **Streams** the answers of Anthropic, OpenAI or OpenRouter models, which call tools to search the knowledge base or to show the timeline, the skills or a photo.
- **Survives a bad connection**: a lost socket, a late answer or a page reload never loses the conversation.
- **Draws a 3D head** that looks at what the visitor does, with WebGL2 shaders written by hand and no 3D library.
- **Comes with a back-office** to read the conversations, correct the cache, edit the settings and follow the costs.

## How a question becomes an answer

```mermaid
flowchart LR
  visitor(["Visitor"]) -->|send_userMessage| intent{"Dialogflow<br/>finds an intent?"}
  intent -->|yes| prepared["Prepared answer<br/>text, skills, timeline, PDF…"]
  intent -->|no| cache{"Close question<br/>in the semantic cache?"}
  cache -->|yes| cached["Cached answer"]
  cache -->|no| llm["LLM<br/>+ retrieved knowledge<br/>+ tools"]
  prepared & cached -->|send_responses| visitor
  llm -->|send_stream, then send_responses| visitor
```

On the server, a message goes through a chain of small steps, listed in [api/src/chat/chains.ts](api/src/chat/chains.ts): each one reads the message, adds what it knows, and calls the next one. In the browser, [client/src/chat/connection](client/src/chat/connection) turns the events of the socket into the state of the page, and the components only show this state.

## The code

One repository, five npm workspaces, all in TypeScript:

```
api/        Express, Socket.IO, MongoDB, Redis   → api/README.md
client/     React 19, Jotai, styled-components    → client/README.md
admin/      React 19, Mantine: the back-office     → admin/README.md
contract/   what the three share: the payloads, the events, the constants
email/      the emails, written with React Email
```

### Where to start reading

| To see                                                              | Open                                                                                        |
| ------------------------------------------------------------------- | ------------------------------------------------------------------------------------------- |
| the steps from a message to its answer                              | [api/src/chat/chains.ts](api/src/chat/chains.ts)                                            |
| an answer of the LLM: quota, cache, knowledge base, stream, timeout | [api/src/chat/middlewares/answerWithLlm/](api/src/chat/middlewares/answerWithLlm)           |
| three LLM providers behind one interface                            | [api/src/controllers/llmController/providers/](api/src/controllers/llmController/providers) |
| the life of a conversation in the browser, without React            | [client/src/chat/connection/conversation.ts](client/src/chat/connection/conversation.ts)    |
| a feature, from its state to its markup                             | [client/src/features/composer/](client/src/features/composer)                               |
| the layout of the timeline, in pure functions                       | [client/src/answers/Timeline/](client/src/answers/Timeline)                                 |
| the engine of the 3D head                                           | [client/src/headEngine/index.ts](client/src/headEngine/index.ts)                            |
| a back-office described as data                                     | [admin/src/collections/](admin/src/collections)                                             |

## Choices

- **Layers that a tool enforces.** A folder imports only the layers below it, and a feature of the client never imports another one. ESLint refuses the rest ([.eslint/](.eslint)).
- **One contract.** The payloads are typed once, in [contract/](contract/src), and parsed with zod when they arrive.
- **Three levels of tests.** Unit tests read from top to bottom, with literal values. Integration tests play whole conversations over a real socket. Browser tests play the production build in Chromium, Firefox and WebKit, accessibility included.
- **State outside React.** The conversation, its scroll and the 3D head are plain TypeScript, and React shows what they hold. React Compiler memoizes, so no component does it by hand.
- **No build for the API.** Node.js runs its TypeScript as it is.

## Made with AI agents

I designed this project and wrote its first version. AI coding agents now write most of the code, under my rules: I decide the features, the architecture and the trade-offs. No change is merged before the linters, the tests and a review by separate agents.

## Run it

The checks need Node.js 24 with npm 11.17 or later. To start the site, with Docker, follow [CONTRIBUTING.md](CONTRIBUTING.md), which also has the conventions.

```bash
git clone https://github.com/ecadagiani/CV-assistant.git
cd CV-assistant
npm ci
npm run check
```

The real resume lives in a private submodule. The checks and the tests run without it, on a fictional one: [api/resources.fixtures](api/resources.fixtures).

## License

[Attribution-NonCommercial 4.0 International (CC BY-NC 4.0)](LICENSE)
