import { useId, useState } from 'react';
import { useTranslation } from 'react-i18next';

import MessageTime from 'src/ui/MessageTime';

import * as Styled from './styles';

/** Marks a text written by the AI, and unfolds what this means for its reader. */
function Origin({ date, isVerified }: { date: Date; isVerified: boolean }) {
  const { i18n, t } = useTranslation();
  const [isOpen, setIsOpen] = useState(false);
  const id = useId();

  // lang: the text above is in the language of its question, which may not be the one of the page
  return (
    <>
      <Styled.OriginButton
        aria-controls={id}
        aria-expanded={isOpen}
        lang={i18n.language}
        onClick={() => {
          setIsOpen(!isOpen);
        }}
        type="button"
      >
        {t(isVerified ? 'AI verified' : 'AI')}
      </Styled.OriginButton>
      <Styled.Explanation hidden={!isOpen} id={id} lang={i18n.language}>
        {t(isVerified ? 'Eden has checked this answer' : 'Eden does not guarantee this answer')}{' '}
        <MessageTime date={date} />
      </Styled.Explanation>
    </>
  );
}

export default Origin;
