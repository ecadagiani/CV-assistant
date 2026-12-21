// The file of an intent in resources/NLU, as the Dialogflow scripts of this folder read it.

/** An intent of resources/NLU: its name in the agent and its training phrases in each language. */
type IntentFile = { en: string[]; fr: string[]; intentName: string };

/** The name of the intent file in the arguments of a script; throws the usage line when it is missing or is a path. */
export function readIntentFileName(args: string[], script: string, options = ''): string {
  const fileName = args.find((arg) => !arg.startsWith('--'));
  if (!fileName || !/^[\w.-]+$/.test(fileName)) {
    throw new Error(`usage: npm run ${script} --workspace api -- <name of resources/NLU/<name>.json>${options}`);
  }
  return fileName;
}

/**
 * Loads an intent file and checks it before any call to the agent: a file without French phrases would leave an
 * intent created or updated in English only.
 */
export async function loadIntentFile(fileName: string): Promise<IntentFile> {
  const { default: intent } = (await import(`#resources/NLU/${fileName}.json`, { with: { type: 'json' } })) as {
    default: Partial<IntentFile>;
  };
  const { en, fr, intentName } = intent;
  if (!intentName || !Array.isArray(en) || !Array.isArray(fr) || en.length === 0 || fr.length === 0) {
    throw new TypeError(`resources/NLU/${fileName}.json needs an intentName, and en and fr arrays with phrases`);
  }
  return { en, fr, intentName };
}

/** The parts of a training phrase: plain text, and "${text[entity](alias)}" for a word that is an entity value. */
function parseTrainingPhrase(phrase: string) {
  // phrase example "Change the language to ${french[language]}."
  return phrase.split(/(\$\{.*?\})/g).map((part) => {
    if (!part.startsWith('${')) {
      return {
        text: part,
      };
    }
    // "${text[entity](variable)}" (variable is optional)
    // eslint-disable-next-line security/detect-unsafe-regex -- local script, run on our own intent files
    const groups = /\$\{(?<sentence>.*)\[(?<entity>.*)\](\((?<alias>\w*)\))?\}/.exec(part)?.groups;
    if (!groups?.['sentence'] || !groups['entity']) {
      throw new Error(`Invalid training phrase: ${phrase}`);
    }

    return {
      // eslint-disable-next-line @typescript-eslint/prefer-nullish-coalescing -- an empty alias falls back to the entity
      alias: groups['alias'] || groups['entity'],
      entityType: `@${groups['entity']}`,
      text: groups['sentence'],
      userDefined: true,
    };
  });
}

/** A phrase of an intent file as the agent stores it. */
export function toTrainingPhrase(phrase: string) {
  return { parts: parseTrainingPhrase(phrase), type: 'EXAMPLE' as const };
}
