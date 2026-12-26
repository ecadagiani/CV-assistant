import { useState } from 'react';

import { adminFetch } from 'src/services/api';
import { noContentSchema } from 'src/services/schemas';
import { setSessionStatus } from 'src/services/session';
import LoginForm from 'src/ui/LoginForm';

import { loginError } from './loginError';

const EXPIRED = 'Your session expired, sign in again.';

/** Opens a session. After an expired one, it says so until an attempt fails. */
function Login({ isExpired }: { isExpired: boolean }) {
  const [error, setError] = useState<string>();
  const [isSubmitting, setIsSubmitting] = useState(false);

  const signIn = async (credentials: { password: string; username: string }) => {
    setIsSubmitting(true);
    setError(undefined);
    try {
      await adminFetch('/session', noContentSchema, { body: credentials, method: 'POST' });
      setSessionStatus('signedIn');
    } catch (failure) {
      setError(loginError(failure));
      setIsSubmitting(false);
    }
  };

  return (
    <LoginForm
      error={error ?? (isExpired ? EXPIRED : undefined)}
      isSubmitting={isSubmitting}
      onSubmit={(credentials) => void signIn(credentials)}
    />
  );
}

export default Login;
