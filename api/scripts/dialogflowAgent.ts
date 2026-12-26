/** The live Dialogflow agent, which the other scripts of this folder edit. */
import dialogflow from '@google-cloud/dialogflow';

const PROJECT_ID = 'resume-assistant-399211';
const agentsClient = new dialogflow.AgentsClient();

export const AGENT_PATH = agentsClient.projectAgentPath(PROJECT_ID);

/** Starts the training that every change of the agent needs. It ends later, in the agent. */
export async function trainAgent(): Promise<void> {
  await agentsClient.trainAgent({ parent: `projects/${PROJECT_ID}/locations/global` });
  console.info('Training of the agent started');
}
