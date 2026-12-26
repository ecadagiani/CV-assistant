import answers from './answers';
import common from './common';
import contact from './contact';
import input from './input';
import skills from './skills';
import timeline from './timeline';

/** A key is the English text itself, or a name in snake_case: always a name when the text has a parameter. */
export default { ...answers, ...common, ...contact, ...input, ...skills, ...timeline };
