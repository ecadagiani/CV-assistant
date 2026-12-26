import { useState } from 'react';

import { AdminApiError, adminFetch } from 'src/services/api';
import { noContentSchema } from 'src/services/schemas';
import { setSessionStatus } from 'src/services/session';
import Button from 'src/ui/Button';
import Notice from 'src/ui/Notice';
import { errorMessage } from 'src/utils/errorMessage';

/** The button that ends the session, under the reason why it could not. */
function SignOut() {
  const [error, setError] = useState<string>();

  const signOut = async () => {
    setError(undefined);
    try {
      await adminFetch('/session', noContentSchema, { method: 'DELETE' });
      setSessionStatus('signedOut');
    } catch (failure) {
      const isAlreadyOver = failure instanceof AdminApiError && failure.status === 401;
      if (isAlreadyOver) setSessionStatus('signedOut');
      else setError(errorMessage(failure));
    }
  };

  return (
    <>
      {error && (
        <Notice
          onClose={() => {
            setError(undefined);
          }}
          tone="error"
        >
          {error}
        </Notice>
      )}
      <Button onClick={() => void signOut()} variant="subtle">
        Sign out
      </Button>
    </>
  );
}

export default SignOut;
