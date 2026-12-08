// Imports the Dialogflow library
import dialogflow from '@google-cloud/dialogflow';

import entity from '#resources/NLU/entity.company.ts';

// Instantiates the Intent Client
const entityClient = new dialogflow.EntityTypesClient();
const agentClient = new dialogflow.AgentsClient();

const projectId = 'resume-assistant-399211';

async function createEntityType() {
  // The path to identify the agent that owns the created intent.
  const agentPath = entityClient.projectAgentPath(projectId);
  const frenchEntities = entity.entries.map(({ synonyms, value }) => ({
    synonyms: synonyms.fr,
    value,
  }));
  const englishEntities = entity.entries.map(({ synonyms, value }) => ({
    synonyms: synonyms.en,
    value,
  }));

  const [createdEntity] = await entityClient.createEntityType({
    entityType: {
      displayName: entity.name,
      entities: englishEntities,
      kind: 'KIND_MAP',
    },
    languageCode: 'en',
    parent: agentPath,
  });
  console.info(`Entity ${String(createdEntity.name)} created, with english synonyms`);

  const [updatedEntity] = await entityClient.updateEntityType({
    entityType: {
      ...createdEntity,
      entities: frenchEntities,
    },
    languageCode: 'fr',
  });
  console.info(`Entity ${String(updatedEntity.name)} updated, with french synonyms`);

  await agentClient.trainAgent({
    parent: `projects/${projectId}/locations/global`,
  });
  console.info('Start agent training');
}

void createEntityType();
