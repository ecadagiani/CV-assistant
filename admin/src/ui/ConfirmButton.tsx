import { Button, Group, Modal, Stack, Text } from '@mantine/core';
import { useState } from 'react';

import { errorMessage } from 'src/utils/errorMessage';

type ConfirmButtonProps = {
  /** The button that runs the action: "Delete 3". */
  confirmLabel: string;
  /** Red, for an action that deletes. */
  danger?: boolean;
  disabled?: boolean;
  label: string;
  /** The dialog closes once it resolves, and shows why when it rejects. */
  onConfirm: () => Promise<unknown>;
  /** What the dialog says before the action runs. */
  warning: string;
};

/** A button whose action runs once it is confirmed in a dialog. */
function ConfirmButton({
  confirmLabel,
  danger = false,
  disabled = false,
  label,
  onConfirm,
  warning,
}: ConfirmButtonProps) {
  const [isOpen, setIsOpen] = useState(false);
  const [isRunning, setIsRunning] = useState(false);
  const [error, setError] = useState<string>();
  const color = danger && { color: 'red' };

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
    } catch (failure) {
      setError(errorMessage(failure));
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
        {...color}
      >
        {label}
      </Button>
      <Modal centered onClose={close} opened={isOpen} title={label}>
        <Stack gap="md">
          <Text size="sm">{warning}</Text>
          {error && (
            <Text c="red" role="alert" size="sm">
              {error}
            </Text>
          )}
          <Group gap="xs" justify="flex-end">
            <Button disabled={isRunning} onClick={close} variant="default">
              Cancel
            </Button>
            <Button loading={isRunning} onClick={() => void run()} {...color}>
              {confirmLabel}
            </Button>
          </Group>
        </Stack>
      </Modal>
    </>
  );
}

export default ConfirmButton;
