import { frenchSpacing } from 'src/utils/frenchSpacing';

import type en from '../en';

import answers from './answers';
import common from './common';
import contact from './contact';
import input from './input';
import skills from './skills';
import timeline from './timeline';
import userMessage from './userMessage';

/** The same texts, with the spaces of the French typography: the files above are written with ordinary ones. */
function typeset<Texts extends Record<string, string>>(texts: Texts): Texts {
  return Object.fromEntries(Object.entries(texts).map(([key, text]) => [key, frenchSpacing(text)])) as Texts;
}

export default {
  common: typeset({ ...answers, ...common, ...contact, ...input, ...skills, ...timeline }),
  userMessage: typeset(userMessage),
} satisfies typeof en;
