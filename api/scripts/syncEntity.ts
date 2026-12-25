/**
 * Makes an entity type of the Dialogflow agent match its file in resources/NLU, then trains the agent.
 *
 *   npm run script:sync-entity --workspace api -- company
 *
 * It needs credentials that can edit the agent (`gcloud auth application-default login`): the service account of the API
 * can only detect intents.
 */
import { SUPPORTED_LANGUAGES } from '@cv-assistant/contract/constants.ts';
import dialogflow from '@google-cloud/dialogflow';
import { parseArgs } from 'node:util';

import type { DialogflowEntityData } from '../src/resourceShapes.ts';

import { AGENT_PATH, trainAgent } from './dialogflowAgent.ts';

const {
  positionals: [name],
} = parseArgs({ allowPositionals: true });
if (!name) throw new Error('usage: npm run script:sync-entity --workspace api -- <name of an entity.<name>.ts>');

const entityTypesClient = new dialogflow.EntityTypesClient();
// the file gives itself this type
const { default: entity } = (await import(`#resources/NLU/entity.${name}.ts`)) as { default: DialogflowEntityData };

const [entityTypes] = await entityTypesClient.listEntityTypes({ parent: AGENT_PATH });
const entityType = entityTypes.find(({ displayName }) => displayName === entity.name) ?? (await createEntityType());

for (const language of SUPPORTED_LANGUAGES) {
  const entities = entity.entries.map(({ synonyms, value }) => ({ synonyms: synonyms[language], value }));
  await entityTypesClient.updateEntityType({ entityType: { ...entityType, entities }, languageCode: language });
  console.info(`Entity ${entity.name} (${language}): ${String(entities.length)} entries`);
}

await trainAgent();

async function createEntityType() {
  const [created] = await entityTypesClient.createEntityType({
    entityType: { displayName: entity.name, kind: 'KIND_MAP' },
    parent: AGENT_PATH,
  });
  return created;
}
