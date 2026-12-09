import { Button, Group, Modal, Stack, Text } from '@mantine/core';
import { useState } from 'react';

type Props = {
  /** The warning shown before running the action. */
  confirm: string;
  /** The label of the button that runs the action, specific: "Delete 3 bans". */
  confirmLabel: string;
  /** Red buttons: the action deletes. */
  danger?: boolean;
  disabled?: boolean;
  label: string;
  /** Runs once confirmed; the dialog closes when it resolves and shows its error when it rejects. */
  onConfirm: () => Promise<unknown>;
};

function errorMessage(error: unknown): string {
  return error instanceof Error ? error.message : String(error);
}

/**
 * A button that asks for confirmation in a dialog before running an action that cannot be undone.
 */
function ConfirmButton({ confirm, confirmLabel, danger = false, disabled = false, label, onConfirm }: Props) {
  const [isOpen, setIsOpen] = useState(false);
  const [isRunning, setIsRunning] = useState(false);
  const [error, setError] = useState<string | undefined>();
  const color = danger ? 'red' : undefined;

  const close = () => {
    setIsOpen(false);
    setError(undefined);
  };

  const run = async () => {
    setIsRunning(true);
    setError(undefined);
    try {
      await onConfirm();
      setIsOpen(false);
    } catch (runError) {
      setError(errorMessage(runError));
    }
    setIsRunning(false);
  };

  return (
    <>
      <Button
        disabled={disabled}
        onClick={() => {
          setIsOpen(true);
        }}
        size="sm"
        variant={danger ? 'light' : 'default'}
        {...(color && { color })}
      >
        {label}
      </Button>
      <Modal centered onClose={close} opened={isOpen} title={label}>
        <Stack gap="md">
          <Text size="sm">{confirm}</Text>
          {error && (
            <Text c="red" role="alert" size="sm">
              {error}
            </Text>
          )}
          <Group gap="xs" justify="flex-end">
            <Button disabled={isRunning} onClick={close} variant="default">
              Cancel
            </Button>
            <Button loading={isRunning} onClick={() => void run()} {...(color && { color })}>
              {confirmLabel}
            </Button>
          </Group>
        </Stack>
      </Modal>
    </>
  );
}

export default ConfirmButton;
