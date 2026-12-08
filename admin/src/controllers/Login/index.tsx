import { useState } from 'react';

import LoginForm from 'src/components/LoginForm';
import { adminFetch } from 'src/services/api';
import { noContentSchema } from 'src/services/schemas';
import { setSessionStatus } from 'src/services/session';

import { loginError } from './loginError.ts';

/**
 * The sign-in screen: POST /api/admin/session, then the app shows the admin.
 */
function Login() {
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
      error={error}
      isSubmitting={isSubmitting}
      onSubmit={(credentials) => {
        void submit(credentials);
      }}
    />
  );
}

export default Login;
