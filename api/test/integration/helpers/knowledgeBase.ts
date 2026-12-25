/** The knowledge base of a test file: the five entries of api/resources.fixtures, which the API loads as it starts. */
import { KnowledgeModel } from '../../../src/models/knowledge.ts';
import { loseVector } from './fakeVectorStore.ts';

/** Two of the five entries. */
export const HOBBIES = 'Robin Example enjoys fictional hiking and board games.';
export const SKILLS = 'Robin Example masters JavaScript and knows Python.';

/** A question close to no entry: they have no z, and the fake embeddings count the letters (see fakeVectorStore.ts). */
export const OFF_TOPIC = 'zzz zzz';

/** As LLM_KNOWLEDGE_MAX_DISTANCE, a text finds only the entry that it repeats. By default, it finds almost all of them. */
export const EXACT_TEXT_ONLY = 0.001;

/** Deletes the entries that a test added, with their vectors. Their keys start with `test_`. */
export async function deleteTestEntries(): Promise<void> {
  const entries = await KnowledgeModel.find({ key: /^test_/ });
  for (const entry of entries) loseVector('knowledges', entry._id);
  await KnowledgeModel.deleteMany({ key: /^test_/ });
}
