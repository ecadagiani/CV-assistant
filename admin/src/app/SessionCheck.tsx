import { useEffect, useState } from 'react';

import { adminFetch } from 'src/services/api';
import { noContentSchema } from 'src/services/schemas';
import { setSessionStatus } from 'src/services/session';
import LoadError from 'src/ui/LoadError';
import Loading from 'src/ui/Loading';
import { errorMessage } from 'src/utils/errorMessage';

/** Asks the API whether the browser holds a session. Its answer replaces this screen: a 401 signs the admin out. */
function SessionCheck() {
  const [attempt, setAttempt] = useState(1);
  const [error, setError] = useState<string>();

  useEffect(
    function checkSession() {
      const controller = new AbortController();
      const { signal } = controller;
      adminFetch('/session', noContentSchema, { signal }).then(
        () => {
          setSessionStatus('signedIn');
        },
        (failure: unknown) => {
          if (!signal.aborted) setError(errorMessage(failure));
        },
      );
      return () => {
        controller.abort();
      };
    },
    [attempt],
  );

  if (error === undefined) return <Loading label="Checking the session" />;
  return (
    <LoadError
      message={error}
      onRetry={() => {
        setError(undefined);
        setAttempt(attempt + 1);
      }}
      title="The admin cannot start"
    />
  );
}

export default SessionCheck;
