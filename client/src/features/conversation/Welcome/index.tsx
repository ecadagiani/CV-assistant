import { useAtomValue } from 'jotai';

import { OWNER_NAME } from 'src/constants';
import { useLanguage } from 'src/i18n';
import { isOpeningState } from 'src/store/connection';
import { headlineState } from 'src/store/headline';
import { localize } from 'src/utils/localize';

import * as Styled from './styles';

/** The title of the page until the first question: a name, and what this person does. */
function Welcome() {
  const language = useLanguage();
  const headline = useAtomValue(headlineState);
  const isOpening = useAtomValue(isOpeningState);
  const lines = headline ? localize(headline, language).split('\n') : [];

  return (
    <Styled.Title>
      <Styled.Name>{OWNER_NAME}</Styled.Name>
      {/* empty while the page opens, to keep room for the lines: the name does not move when they come */}
      {(isOpening || lines.length > 0) && (
        <Styled.Lines>
          {lines.map((line, index) => (
            // not the text as the key: two lines can be the same
            <p key={index}>{line}</p>
          ))}
        </Styled.Lines>
      )}
    </Styled.Title>
  );
}

export default Welcome;
