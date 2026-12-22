import { AlertButtonConfirm } from 'src/components/Alert/styles';
import en from 'src/i18n/en';
import fr from 'src/i18n/fr';

import { AppErrorContainer } from './styles';

/**
 * Stands for the whole page when it failed to render. i18next or a provider may be what failed: the texts come straight
 * from their files, in both languages.
 */
function AppError() {
  return (
    <AppErrorContainer role="alert">
      <p lang="en">{en.common['The page encountered an error']}</p>
      <p lang="fr">{fr.common['The page encountered an error']}</p>
      <AlertButtonConfirm
        onClick={() => {
          window.location.reload();
        }}
        type="button"
      >
        <span lang="en">{en.common['Reload the page']}</span> / <span lang="fr">{fr.common['Reload the page']}</span>
      </AlertButtonConfirm>
    </AppErrorContainer>
  );
}

export default AppError;
