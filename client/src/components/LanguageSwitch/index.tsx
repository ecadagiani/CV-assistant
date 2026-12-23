import { useId } from 'react';
import { useTranslation } from 'react-i18next';

import * as Styled from './styles';

/** Each language is named in itself, for the visitor who does not read the other one. */
const LANGUAGES = [
  { code: 'fr', name: 'Français' },
  { code: 'en', name: 'English' },
];

/** The language of the page and of the answers: native radios, so that the arrows move and select. */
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
              void i18n.changeLanguage(code);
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
