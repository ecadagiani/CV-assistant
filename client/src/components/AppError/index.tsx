import { RESUME_NAME } from 'src/constants';
import en from 'src/i18n/en';
import fr from 'src/i18n/fr';
import 'src/styles/appError.css';

/**
 * Stands for the whole page when it failed to render. i18next, a provider or a styled component may be what failed: the
 * texts come straight from their files, in both languages, and the styles from a style sheet.
 */
function AppError() {
  return (
    <main>
      <div className="app-error" role="alert">
        <h1>{RESUME_NAME}</h1>
        <div>
          <p lang="fr">{fr.common['The page encountered an error']}</p>
          <p lang="en">{en.common['The page encountered an error']}</p>
        </div>
        <button
          onClick={() => {
            window.location.reload();
          }}
          type="button"
        >
          <span lang="fr">{fr.common['Reload the page']}</span> · <span lang="en">{en.common['Reload the page']}</span>
        </button>
      </div>
    </main>
  );
}

export default AppError;
