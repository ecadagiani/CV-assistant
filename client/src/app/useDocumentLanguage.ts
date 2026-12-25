import { useEffect } from 'react';
import { useTranslation } from 'react-i18next';

/** Tells the browser and the screen readers which language the page is in. */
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
