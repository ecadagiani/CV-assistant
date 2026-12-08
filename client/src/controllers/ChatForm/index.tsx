import { useAtomValue } from 'jotai';

import { INPUT_TYPE } from 'src/constants';
import FormContactSimple from 'src/controllers/FormContactSimple';
import FormDefault from 'src/controllers/FormDefault';
import { inputTypeState } from 'src/store/input';

import FormTransition from './FormTransition';
import { FormContainer } from './styles';

function ChatForm() {
  const input = useAtomValue(inputTypeState);
  let showedType = input.type;
  switch (input.type) {
    case INPUT_TYPE.CONTACT_SIMPLE:
      showedType = INPUT_TYPE.CONTACT_SIMPLE;
      break;
    case INPUT_TYPE.DEFAULT:
    default:
      showedType = INPUT_TYPE.DEFAULT;
      break;
  }

  return (
    <FormContainer>
      <FormTransition show={showedType === INPUT_TYPE.CONTACT_SIMPLE}>
        <FormContactSimple />
      </FormTransition>
      <FormTransition show={showedType === INPUT_TYPE.DEFAULT}>
        <FormDefault />
      </FormTransition>
    </FormContainer>
  );
}

export default ChatForm;
