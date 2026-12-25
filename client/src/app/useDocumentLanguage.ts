import { useEffect } from 'react';
import { useTranslation } from 'react-i18next';

export function useDocumentLanguage(): void {
  const { i18n } = useTranslation();
  const { language } = i18n;

  useEffect(
    function setDocumentLanguage() {
      document.documentElement.lang = language;
    },
    [language],
  );
}
