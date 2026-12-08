import type { ReactNode } from 'react';

import { useTranslation } from 'react-i18next';

import Tooltip from 'src/components/Tooltip';

import { ErrorMessage, InputLabel, InputText } from './styles';

interface ContactFieldProps {
  /** The input or the textarea of the field. */
  children: ReactNode;
  errorMessage?: ReactNode;
  isRequired?: boolean | undefined;
  label: string;
}

/** The label of a field of the contact form, with its required mark and its error. */
function ContactField({ children, errorMessage, isRequired = true, label }: ContactFieldProps) {
  const { t } = useTranslation();
  return (
    <InputLabel>
      <InputText>
        {label}
        {isRequired && (
          <>
            <span data-tooltip-id="contact-form-tooltip-email">*</span>
            <Tooltip content={t('required')} id="contact-form-tooltip-email" place="top" />
          </>
        )}
      </InputText>
      {children}
      {errorMessage && <ErrorMessage>{errorMessage}</ErrorMessage>}
    </InputLabel>
  );
}

export default ContactField;
