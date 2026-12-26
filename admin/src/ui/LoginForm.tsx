import type { SubmitEvent } from 'react';

import { Alert, Button, Center, Paper, PasswordInput, Stack, TextInput, Title } from '@mantine/core';
import { useState } from 'react';

type LoginFormProps = {
  /** Why the visitor has to sign in again. */
  error: string | undefined;
  isSubmitting: boolean;
  onSubmit: (credentials: { password: string; username: string }) => void;
};

function LoginForm({ error, isSubmitting, onSubmit }: LoginFormProps) {
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');

  const submit = (event: SubmitEvent) => {
    event.preventDefault();
    onSubmit({ password, username });
  };

  return (
    <Center mih="100vh" p="md">
      <Paper maw={380} p="xl" shadow="sm" w="100%" withBorder>
        <form onSubmit={submit}>
          <Stack gap="md">
            <Title order={1} size="h3">
              Sign in to the admin
            </Title>
            <TextInput
              autoComplete="username"
              label="Username"
              onChange={(event) => {
                setUsername(event.currentTarget.value);
              }}
              required
              value={username}
            />
            <PasswordInput
              autoComplete="current-password"
              label="Password"
              onChange={(event) => {
                setPassword(event.currentTarget.value);
              }}
              required
              value={password}
            />
            {error && (
              <Alert color="red" role="alert" variant="light">
                {error}
              </Alert>
            )}
            <Button fullWidth loading={isSubmitting} type="submit">
              Sign in
            </Button>
          </Stack>
        </form>
      </Paper>
    </Center>
  );
}

export default LoginForm;
