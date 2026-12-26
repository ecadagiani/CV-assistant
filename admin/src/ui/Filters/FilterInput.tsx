import { Group, Input, NumberInput, SegmentedControl, Select, Text, TextInput } from '@mantine/core';

import type { AdminFilterType } from '@cv-assistant/contract/admin.ts';

const BOOLEAN_CHOICES = [
  { label: 'Any', value: '' },
  { label: 'Yes', value: 'true' },
  { label: 'No', value: 'false' },
];

type FilterInputProps = {
  error: string | undefined;
  label: string;
  /** `key` is the path of the filter, followed by `.from` or `.to` for a date. */
  onChange: (key: string, value: string) => void;
  /** By value. A value without a label shows as it is. */
  optionLabels?: Readonly<Record<string, string>> | undefined;
  path: string;
  type: AdminFilterType;
  /** The text of every filter, by the same keys. */
  values: Record<string, string>;
};

/** The input that suits the type of a filter. */
function FilterInput({ error, label, onChange, optionLabels = {}, path, type, values }: FilterInputProps) {
  const value = values[path] ?? '';
  if (typeof type === 'object') {
    return (
      <Select
        clearable
        data={type.enum.map((choice) => ({ label: optionLabels[choice] ?? choice, value: choice }))}
        label={label}
        onChange={(next) => {
          onChange(path, next ?? '');
        }}
        searchable
        value={value || null}
      />
    );
  }
  switch (type) {
    case 'boolean':
      return (
        <Input.Wrapper label={label}>
          <SegmentedControl
            data={BOOLEAN_CHOICES}
            fullWidth
            onChange={(next) => {
              onChange(path, next);
            }}
            value={value}
          />
        </Input.Wrapper>
      );
    case 'date':
      return (
        <Input.Wrapper label={label}>
          <Group gap="xs" grow wrap="nowrap">
            {(['from', 'to'] as const).map((bound) => (
              <TextInput
                aria-label={`${label} ${bound}`}
                key={bound}
                leftSection={<Text size="xs">{bound}</Text>}
                leftSectionWidth={40}
                onChange={(event) => {
                  onChange(`${path}.${bound}`, event.currentTarget.value);
                }}
                type="date"
                value={values[`${path}.${bound}`] ?? ''}
              />
            ))}
          </Group>
        </Input.Wrapper>
      );
    case 'id':
    case 'text':
      return (
        <TextInput
          error={error}
          label={label}
          onChange={(event) => {
            onChange(path, event.currentTarget.value);
          }}
          {...(type === 'id' && { placeholder: '24 hexadecimal characters', spellCheck: false })}
          value={value}
        />
      );
    case 'number':
      return (
        <NumberInput
          label={label}
          onChange={(next) => {
            onChange(path, String(next));
          }}
          value={value}
        />
      );
  }
}

export default FilterInput;
