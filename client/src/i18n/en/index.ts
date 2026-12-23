import answers from './answers';
import common from './common';
import contact from './contact';
import input from './input';
import skills from './skills';
import timeline from './timeline';
import userMessage from './userMessage';

export default {
  common: { ...answers, ...common, ...contact, ...input, ...skills, ...timeline },
  userMessage,
};
