import type { ChangeEvent, ComponentProps } from 'react';

import { useId } from 'react';

import Glyph from 'src/ui/Glyph';

import type { ContactFieldName } from './contactErrors';

import * as Styled from './fieldStyles';

type ContactFieldProps = {
  error?: string | undefined;
  label: string;
  name: ContactFieldName;
  onBlur?: (() => void) | undefined;
  onChange: (value: string) => void;
  type: 'email' | 'text' | 'textarea';
  value: string;
} & Pick<ComponentProps<'input'>, 'autoComplete' | 'maxLength' | 'readOnly'>;

function ContactField({ error, label, onChange, type, ...props }: ContactFieldProps) {
  const isMultiline = type === 'textarea';
  const fieldId = useId();
  const errorId = useId();
  const fieldProps = {
    ...props,
    'aria-describedby': error ? errorId : undefined,
    'aria-invalid': error ? true : undefined,
    id: fieldId,
    onChange: (event: ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => {
      onChange(event.target.value);
    },
    required: true,
  };

  return (
    <Styled.Field $isWide={isMultiline} $isWrong={error !== undefined}>
      <Styled.Label htmlFor={fieldId}>{label}</Styled.Label>
      {isMultiline ? <Styled.LongInput {...fieldProps} rows={3} /> : <Styled.Input {...fieldProps} type={type} />}
      {error !== undefined && (
        <Styled.FieldError id={errorId} role="alert">
          <Glyph name="close" /> {error}
        </Styled.FieldError>
      )}
    </Styled.Field>
  );
}

export default ContactField;
