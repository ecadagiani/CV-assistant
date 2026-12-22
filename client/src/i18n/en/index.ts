import answers from './answers';
import common from './common';
import contact from './contact';
import input from './input';
import timeline from './timeline';
import userMessage from './userMessage';

export default {
  common: { ...answers, ...common, ...contact, ...input, ...timeline },
  userMessage,
};
