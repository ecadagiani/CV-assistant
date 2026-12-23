import { useId, useState } from 'react';
import { useTranslation } from 'react-i18next';

import MessageTime from 'src/components/MessageTime';

import * as Styled from './styles';

/**
 * Says that the AI wrote the text above it, and unfolds what this means for the reader: in the language of the page,
 * which can differ from the one of the text.
 */
function Origin({ date, isVerified }: { date: Date; isVerified: boolean }) {
  const { i18n, t } = useTranslation();
  const [isOpen, setIsOpen] = useState(false);
  const id = useId();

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
