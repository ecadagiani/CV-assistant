import { useId, useState } from 'react';
import { useTranslation } from 'react-i18next';

import MessageTime from 'src/components/MessageTime';

import * as Styled from './styles';

/** Says that the AI wrote the text above it, and unfolds what this means for the reader. */
function Origin({ date, isVerified }: { date: Date; isVerified: boolean }) {
  const { t } = useTranslation();
  const [isOpen, setIsOpen] = useState(false);
  const id = useId();

  return (
    <>
      <Styled.OriginButton
        aria-controls={id}
        aria-expanded={isOpen}
        onClick={() => {
          setIsOpen(!isOpen);
        }}
        type="button"
      >
        {t(isVerified ? 'AI verified' : 'AI')}
      </Styled.OriginButton>
      <Styled.Explanation hidden={!isOpen} id={id}>
        {t(isVerified ? 'Eden has checked this answer' : 'Eden does not guarantee this answer')}{' '}
        <MessageTime date={date} />
      </Styled.Explanation>
    </>
  );
}

export default Origin;
