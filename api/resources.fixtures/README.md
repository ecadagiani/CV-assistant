# Test resources

Public stand-in for the private submodule `api/resources`, so that the API runs and its tests pass on a clone without access to the submodule (CI on pull requests, cloud agents).

- **Same contract.** The folder has the same structure and exports as the submodule. The application vocabulary (`constants/intents.ts`, `responseId.ts`, `questionId.ts`, `payloads.ts`, `buttons.ts`) uses the same ids, so the tested logic is the real one.
- **Fictional content.** Everything else describes Robin Example, a fictional developer: four timeline events (one of them ongoing), a few skills, five knowledge entries, a short prompt, a placeholder image and PDF. Never copy content from the private submodule here: this repository is public.
- **Kept small.** Only what the code reads. Add an entry when a test needs it, or when the submodule gains a new id (add it here too, with fictional text).

## How the API picks a folder

| What                                                               | Real submodule (default) | Fixtures                                                                                                                   |
| ------------------------------------------------------------------ | ------------------------ | -------------------------------------------------------------------------------------------------------------------------- |
| `import … from '#resources/…'`                                     | `api/resources/…`        | `api/resources.fixtures/…` with the `fixtures` condition: `node --conditions=fixtures`, or Vitest (see `vitest.config.ts`) |
| Files read at runtime (locales, knowledge base, images, documents) | `RESOURCES_DIR` unset    | `RESOURCES_DIR=resources.fixtures`                                                                                         |

`npm run typecheck` checks the fixtures. `npm run typecheck:resources` checks the real submodule against the same shapes (`src/resourceShapes.ts`): run it after a change in `api/resources`.

Vitest sets both. To run the whole API on the fixtures: `RESOURCES_DIR=resources.fixtures node --conditions=fixtures index.ts`.
