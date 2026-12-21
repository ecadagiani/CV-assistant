// Makes an entity type of the Dialogflow agent match its file in resources/NLU: creates it when it is missing, else
// replaces its entries in English and in French, then trains the agent.
//
//   npm run script:sync-entity --workspace api -- company
//
// It needs credentials allowed to edit the agent (`gcloud auth application-default login`): the service account of
// the API can only detect intents.
import dialogflow from '@google-cloud/dialogflow';

import type { DialogflowEntityData } from '../src/resourceShapes.ts';

import { DIALOGFLOW_PROJECT_ID } from './dialogflowProject.ts';

const entityClient = new dialogflow.EntityTypesClient();
const agentClient = new dialogflow.AgentsClient();

async function syncEntityType(fileName: string) {
  const { default: entity } = (await import(`#resources/NLU/entity.${fileName}.ts`)) as {
    default: DialogflowEntityData;
  };
  const agentPath = entityClient.projectAgentPath(DIALOGFLOW_PROJECT_ID);
  const entitiesOf = (language: 'en' | 'fr') =>
    entity.entries.map(({ synonyms, value }) => ({ synonyms: synonyms[language], value }));

  const [entityTypes] = await entityClient.listEntityTypes({ languageCode: 'en', parent: agentPath });
  let entityType = entityTypes.find(({ displayName }) => displayName === entity.name);
  if (entityType) {
    [entityType] = await entityClient.updateEntityType({
      entityType: { ...entityType, entities: entitiesOf('en') },
      languageCode: 'en',
    });
  } else {
    [entityType] = await entityClient.createEntityType({
      entityType: { displayName: entity.name, entities: entitiesOf('en'), kind: 'KIND_MAP' },
      languageCode: 'en',
      parent: agentPath,
    });
  }
  await entityClient.updateEntityType({
    entityType: { ...entityType, entities: entitiesOf('fr') },
    languageCode: 'fr',
  });
  console.info(`Entity ${entity.name}: ${String(entity.entries.length)} entries, in English and in French`);

  await agentClient.trainAgent({ parent: `projects/${DIALOGFLOW_PROJECT_ID}/locations/global` });
  console.info('Start agent training');
}

const [fileName] = process.argv.slice(2);
if (!fileName || !/^[a-z]+$/.test(fileName)) {
  throw new Error('usage: npm run script:sync-entity --workspace api -- <name of resources/NLU/entity.<name>.ts>');
}
void syncEntityType(fileName);
