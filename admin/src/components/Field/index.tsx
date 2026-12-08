import { NumberInput, Select, Switch, Textarea, TextInput } from '@mantine/core';

import type { FormInput } from 'src/utils/formValues';

type Props = {
  /** How the value is read, shown between the label and the input. */
  description?: string | undefined;
  /** Shown under the input, in red: the error of the API for this field. */
  error?: string | undefined;
  input: FormInput;
  label: string;
  onChange: (value: string) => void;
  /** The choices of a select. */
  options?: readonly string[] | undefined;
  /** The draft as text: 'true' or 'false' for a boolean, the JSON text for json, any text for mixed. */
  value: string;
};

/**
 * One input of a form, chosen by the kind of value it edits. Every value is a string: the form converts it on submit.
 */
function Field({ description, error, input, label, onChange, options = [], value }: Props) {
  const common = { description, error, label };
  switch (input) {
    case 'boolean':
      return (
        <Switch
          checked={value === 'true'}
          onChange={(event) => {
            onChange(String(event.currentTarget.checked));
          }}
          {...common}
        />
      );
    case 'json':
    case 'mixed':
    case 'textarea':
      return (
        <Textarea
          autosize
          maxRows={20}
          minRows={input === 'json' ? 6 : 3}
          onChange={(event) => {
            onChange(event.currentTarget.value);
          }}
          spellCheck={input === 'textarea'}
          {...(input !== 'textarea' && { styles: { input: { fontFamily: 'var(--mantine-font-family-monospace)' } } })}
          value={value}
          {...common}
        />
      );
    case 'number':
      return (
        <NumberInput
          onChange={(next) => {
            onChange(String(next));
          }}
          value={value}
          {...common}
        />
      );
    case 'select':
      return (
        <Select
          allowDeselect={false}
          // a stored value outside today's choices stays selectable
          data={value && !options.includes(value) ? [value, ...options] : [...options]}
          onChange={(next) => {
            onChange(next ?? '');
          }}
          value={value || null}
          {...common}
        />
      );
    case 'text':
      return (
        <TextInput
          onChange={(event) => {
            onChange(event.currentTarget.value);
          }}
          value={value}
          {...common}
        />
      );
  }
}

export default Field;
