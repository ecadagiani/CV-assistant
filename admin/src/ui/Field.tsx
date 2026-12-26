import { NumberInput, Select, Switch, Textarea, TextInput } from '@mantine/core';

import type { FormInput } from 'src/utils/formValues';

type Options = Readonly<Record<string, string>>;

type FieldProps = {
  description?: string | undefined;
  error?: string | undefined;
  input: FormInput;
  label: string;
  onChange: (value: string) => void;
  /** The label of each choice of a select, by value. */
  options?: Options | undefined;
  /** Adds an asterisk to the label: the form checks the value. */
  required?: boolean | undefined;
  /** Always a text, such as 'true' or the JSON of an object. */
  value: string;
};

/** A stored value that is no longer a choice stays one, under its own name. */
const selectChoices = (options: Options, value: string) =>
  Object.entries(value && !Object.hasOwn(options, value) ? { [value]: value, ...options } : options).map(
    ([choice, label]) => ({ label, value: choice }),
  );

/** The input of a form that suits a kind of value. */
function Field({ description, error, input, label, onChange, options = {}, required = false, value }: FieldProps) {
  const common = { description, error, label, required };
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
          data={selectChoices(options, value)}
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
