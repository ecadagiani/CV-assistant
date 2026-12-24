import type { ChangeEvent, SyntheticEvent } from 'react';

import { useAtomValue, useSetAtom } from 'jotai';
import { useRef } from 'react';
import { useTranslation } from 'react-i18next';

import { useConversationActions } from 'src/chat/connection/useConversationActions';
import { DEFAULT_INPUT_MAX_LENGTH } from 'src/constants';
import { isSendingBlockedState } from 'src/store/answer';
import { COMMAND_PREFIX, questionValueState, typeTextState } from 'src/store/input';
import { keepTextState } from 'src/store/notices';
import Glyph from 'src/ui/Glyph';

import MenuButton from '../CommandMenu/MenuButton';
import { useCommandMenu } from '../CommandMenu/useCommandMenu';
import * as Styled from './styles';
import { useQuestionFieldFocus } from './useQuestionFieldFocus';

/** The field of the question, between the button of the menu and the one that sends. */
function MessageForm() {
  const { t } = useTranslation();
  const formRef = useRef<HTMLFormElement>(null);
  const fieldRef = useRef<HTMLTextAreaElement>(null);
  const { isCommand = false, payload = '', value } = useAtomValue(questionValueState);
  const setText = useSetAtom(typeTextState);
  const isChatWaiting = useAtomValue(isSendingBlockedState);
  const keepText = useSetAtom(keepTextState);
  const { sendDefaultMessage } = useConversationActions();
  const focusField = useQuestionFieldFocus(fieldRef, isChatWaiting);
  const menu = useCommandMenu({
    barRef: formRef,
    field: { query: isCommand ? value.slice(COMMAND_PREFIX.length) : null, ref: fieldRef, setText },
  });

  const text = value.trim();
  const hasQuestion = text !== '' && !isCommand;

  const submit = () => {
    if (!hasQuestion) return;
    if (isChatWaiting) {
      keepText();
      return;
    }
    sendDefaultMessage({ payload, text });
    setText('');
    focusField();
  };

  return (
    <Styled.Bar
      $isMenuOpen={menu.isOpen}
      noValidate
      onKeyDown={menu.onKeyDown}
      onSubmit={(event: SyntheticEvent) => {
        event.preventDefault();
        submit();
      }}
      ref={formRef}
    >
      <MenuButton menu={menu} />
      <Styled.Prompt aria-hidden="true">
        <Glyph name="prompt" />
      </Styled.Prompt>
      <Styled.Question
        {...menu.fieldProps}
        aria-label={t('Your question')}
        autoComplete="off"
        enterKeyHint="send"
        maxLength={DEFAULT_INPUT_MAX_LENGTH}
        onChange={(event: ChangeEvent<HTMLTextAreaElement>) => {
          // maxLength does not count what a script or some keyboards write
          setText(event.target.value.slice(0, DEFAULT_INPUT_MAX_LENGTH));
        }}
        onEnter={menu.isOpen ? undefined : submit}
        placeholder={t('Ask a question')}
        ref={fieldRef}
        value={value}
      />
      <Styled.SendButton aria-disabled={!hasQuestion || isChatWaiting} glyph="send" label={t('Send')} type="submit" />
    </Styled.Bar>
  );
}

export default MessageForm;
