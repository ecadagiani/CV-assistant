import { useTranslation } from 'react-i18next';

import * as Styled from './styles';

function ButtonsLanguage({ onSelectLanguage }: { onSelectLanguage?: ((language: string) => void) | undefined }) {
  const { i18n } = useTranslation();

  const onClickLanguage = (language: string) => () => {
    void i18n.changeLanguage(language);
    onSelectLanguage?.(language);
  };

  return (
    <Styled.ButtonsLanguageTimelineContainer>
      <Styled.ButtonsLanguageContainer>
        <Styled.Button $selected={i18n.language === 'fr'} onClick={onClickLanguage('fr')}>
          🇫🇷
        </Styled.Button>
        <Styled.Button $selected={i18n.language === 'en'} onClick={onClickLanguage('en')}>
          🇬🇧
        </Styled.Button>
      </Styled.ButtonsLanguageContainer>
    </Styled.ButtonsLanguageTimelineContainer>
  );
}

export default ButtonsLanguage;
