# Client

The page of the chat: React 19 with React Compiler, Jotai, styled-components, i18next, Vite.

## Layers

```
main.tsx
app/          the page: puts the features together
features/     conversation, composer, notices, announcer, head: views connected to the chat
answers/      what the assistant can send: text, pictures, skills, timeline, events, files
ui/           generic components: buttons, dialogs, glyphs, markdown
chat/         the logic of the chat, without UI: the connection, the scroll, the focus of the input
headEngine/   the 3D head: knows neither React nor the chat
store/        the state of the page, in Jotai atoms (they end with State, or with Action when they can only be written)
services/     the HTTP and socket calls, and the zod schemas of what they receive
hooks/  utils/  constants/  i18n/  styles/
```

A folder imports only what [.eslint/client.js](../.eslint/client.js) lists for it, and a feature never imports another one.

## From a question to its answer

1. The features act through [useConversationActions](src/chat/connection/useConversationActions.ts): ask a question, send the contact form, start over, undo, try again. [sendMessage.ts](src/chat/connection/sendMessage.ts) puts the question on the page and sends it on the socket. While the connection is down, the last question waits for it to come back.
2. [joinConversation.ts](src/chat/connection/joinConversation.ts) listens to the socket. [services/serverSchemas.ts](src/services/serverSchemas.ts) parses each event, then [showServerResponses.ts](src/chat/connection/showServerResponses.ts) changes the atoms of [store/](src/store). An LLM answer is streamed: an empty message, its text in chunks ([showStreamedText.ts](src/chat/connection/showStreamedText.ts)), then the complete message, which replaces it.
3. The features read the atoms and render.

[conversation.ts](src/chat/connection/conversation.ts) opens the conversation: `/api/start` gives its id, the secret of the visitor and the history, then the socket joins it. An answer lost with the connection is recovered from the history.

## The scroll

[chat/scroll/](src/chat/scroll) keeps the last exchange in view while an answer grows, and leaves the visitor alone as soon as they scroll away. Start with [conversationScroll.ts](src/chat/scroll/conversationScroll.ts), which measures the page and scrolls. Browsers disagree on almost everything here, so the decisions are pure functions, tested with literal cases, and Playwright plays the whole thing in three engines.

## The 3D head

A mesh seen through a filter of coarse cells, drawn by WebGL2 shaders written for it, without a 3D library. The page tells the engine what happens (`HeadInput`, in [headEngine/types.ts](src/headEngine/types.ts)): whether an answer is awaited, what the assistant says, where the visitor is typing. The engine alone chooses where the head looks, when it turns and how its mouth moves.

Start with [headEngine/index.ts](src/headEngine/index.ts), which plays one frame from end to end, then read `face/` (what the head does), `rendering/` (how it is drawn) and `mesh/` (its shape).

It loads after the first text, in a chunk of its own, and the chat works without it. It requests no frame when nothing moves or when nobody can see it. It stands still for a visitor who froze it or who prefers reduced motion, and on a computer too slow to move it. Without WebGL2, it is a flat image. The shader functions based on the work of others are credited in [public/licenses.txt](public/licenses.txt).

## Tests

Unit tests sit next to the code and run in jsdom, which has no layout: what depends on a size, a scroll or a frame is tested in [e2e/](e2e), on the production build, against a scripted API.

```bash
npm test
npm run test:e2e -- --project=chromium
```
