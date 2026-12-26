/**
 * Lists the intents of the Dialogflow agent whose name starts with a prefix, and deletes them with --yes.
 *
 *   npm run script:delete-intents --workspace api -- smalltalk.          lists them
 *   npm run script:delete-intents --workspace api -- smalltalk. --yes    deletes them, then trains the agent
 *
 * It needs credentials that can edit the agent (`gcloud auth application-default login`). A deleted intent cannot be
 * restored: export the agent first (Dialogflow console > Settings > Export and Import).
 */
import dialogflow from '@google-cloud/dialogflow';
import _ from 'lodash';
import { parseArgs } from 'node:util';

import { AGENT_PATH, trainAgent } from './dialogflowAgent.ts';

const {
  positionals: [prefix],
  values: { yes: isConfirmed },
} = parseArgs({ allowPositionals: true, options: { yes: { type: 'boolean' } } });
// a shorter prefix, such as "s", would match most of the agent
if (!prefix || prefix.length < 3) {
  throw new Error('usage: npm run script:delete-intents --workspace api -- <prefix, 3 characters or more> [--yes]');
}

const intentsClient = new dialogflow.IntentsClient();
const [intents] = await intentsClient.listIntents({ parent: AGENT_PATH });
const matching = intents.filter(({ displayName }) => displayName?.startsWith(prefix));
console.info(`${String(matching.length)} of ${String(intents.length)} intents start with "${prefix}":`);
for (const { displayName } of matching) console.info(`  ${String(displayName)}`);

if (!isConfirmed) {
  console.info('Nothing deleted: add --yes to delete them.');
} else if (matching.length > 0) {
  const [operation] = await intentsClient.batchDeleteIntents({
    intents: matching.map((intent) => _.pick(intent, 'name')),
    parent: AGENT_PATH,
  });
  await operation.promise();
  console.info(`${String(matching.length)} intents deleted`);
  await trainAgent();
}
