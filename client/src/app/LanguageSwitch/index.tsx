import { useId } from 'react';
import { useTranslation } from 'react-i18next';

import { LANGUAGES } from 'src/constants/languages';
import { chooseLanguage } from 'src/i18n';

import * as Styled from './styles';

/** The language of the page and of the answers. Native radios, so that the arrow keys move and select. */
function LanguageSwitch() {
  const { i18n, t } = useTranslation();
  const groupName = useId();

  return (
    <Styled.Languages aria-label={t('Language')} role="radiogroup">
      {LANGUAGES.map(({ code, name }) => (
        <Styled.Language key={code}>
          <input
            aria-label={name}
            checked={i18n.language === code}
            lang={code}
            name={groupName}
            onChange={() => {
              chooseLanguage(code);
            }}
            type="radio"
            value={code}
          />
          <Styled.Code aria-hidden="true">{code}</Styled.Code>
        </Styled.Language>
      ))}
    </Styled.Languages>
  );
}

export default LanguageSwitch;
