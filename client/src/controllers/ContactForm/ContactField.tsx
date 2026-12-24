import type { ChangeEvent, ComponentProps } from 'react';

import { useId } from 'react';

import Glyph from 'src/components/Glyph';

import type { ContactFieldName } from './validateContact';

import * as Styled from './fieldStyles';

type ContactFieldProps = {
  /** What is wrong in the field, in the language of the page. */
  error?: string | undefined;
  label: string;
  name: ContactFieldName;
  onBlur?: (() => void) | undefined;
  onChange: (value: string) => void;
  /** A textarea holds several lines, over the whole width of the form. */
  type: 'email' | 'text' | 'textarea';
  value: string;
} & Pick<ComponentProps<'input'>, 'autoComplete' | 'maxLength' | 'readOnly'>;

/** A field under its label, which stays visible, and over its error. */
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
