import { useState } from 'react';

import LoginForm from 'src/components/LoginForm';
import { adminFetch } from 'src/services/api';
import { noContentSchema } from 'src/services/schemas';
import { setSessionStatus } from 'src/services/session';

import { loginError } from './loginError.ts';

const EXPIRED = 'Your session expired, sign in again.';

/**
 * The sign-in screen: POST /api/admin/session, then the app shows the admin. `expired`: a request of the session
 * answered 401, which the screen says until an attempt fails.
 */
function Login({ expired }: { expired: boolean }) {
  const [error, setError] = useState<string | undefined>();
  const [isSubmitting, setIsSubmitting] = useState(false);

  const submit = async (credentials: { password: string; username: string }) => {
    setIsSubmitting(true);
    setError(undefined);
    try {
      await adminFetch('/session', noContentSchema, { body: credentials, method: 'POST' });
      setSessionStatus('signedIn');
    } catch (loginFailure) {
      setError(loginError(loginFailure));
      setIsSubmitting(false);
    }
  };

  return (
    <LoginForm
      error={error ?? (expired ? EXPIRED : undefined)}
      isSubmitting={isSubmitting}
      onSubmit={(credentials) => {
        void submit(credentials);
      }}
    />
  );
}

export default Login;
