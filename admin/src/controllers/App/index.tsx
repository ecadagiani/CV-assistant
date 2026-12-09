import { useEffect, useState } from 'react';

import Button from 'src/components/Button';
import Loading from 'src/components/Loading';
import Notice from 'src/components/Notice';
import Theme from 'src/components/Theme';
import Login from 'src/controllers/Login';
import useSession from 'src/hooks/useSession';
import { AdminApiError, adminFetch } from 'src/services/api';
import { noContentSchema } from 'src/services/schemas';
import { setSessionStatus } from 'src/services/session';

import Workspace from './Workspace.tsx';

/**
 * Asks the API whether the browser holds a session, then shows the login or the admin. A 401 of any later call
 * brings the login back.
 */
function App() {
  const status = useSession();
  const [checkError, setCheckError] = useState<AdminApiError | undefined>();
  const [checks, setChecks] = useState(0);

  useEffect(() => {
    const controller = new AbortController();
    adminFetch('/session', noContentSchema, { signal: controller.signal }).then(
      () => {
        setSessionStatus('signedIn');
      },
      (error: unknown) => {
        // a 401 has already signed the app out
        if (controller.signal.aborted || (error instanceof AdminApiError && error.status === 401)) return;
        setCheckError(error instanceof AdminApiError ? error : new AdminApiError(0, { error: String(error) }));
      },
    );
    return () => {
      controller.abort();
    };
  }, [checks]);

  const screen = () => {
    if (status === 'signedIn') return <Workspace />;
    if (status === 'signedOut' || status === 'expired') return <Login expired={status === 'expired'} />;
    if (!checkError) return <Loading label="Checking the session" />;
    return (
      <Notice
        actions={
          <Button
            onClick={() => {
              setCheckError(undefined);
              setChecks(checks + 1);
            }}
          >
            Try again
          </Button>
        }
        title="The admin cannot start"
        tone="error"
      >
        {checkError.message}
      </Notice>
    );
  };

  return <Theme>{screen()}</Theme>;
}

export default App;
