import type { ReactNode } from 'react';

import { useTranslation } from 'react-i18next';

import Tooltip from 'src/components/Tooltip';
import { useUniqId } from 'src/hooks/useUniqId';

import { ErrorMessage, InputLabel, InputText } from './styles';

type ContactFieldProps = {
  /** The input or the textarea of the field. */
  children: ReactNode;
  errorMessage?: ReactNode;
  isRequired?: boolean | undefined;
  label: string;
};

/** The label of a field of the contact form, with its required mark and its error. */
function ContactField({ children, errorMessage, isRequired = true, label }: ContactFieldProps) {
  const { t } = useTranslation();
  const tooltipId = useUniqId('contact-form-tooltip-');
  return (
    <InputLabel>
      <InputText>
        {label}
        {isRequired && (
          <>
            <span data-tooltip-id={tooltipId}>*</span>
            <Tooltip content={t('required')} id={tooltipId} place="top" />
          </>
        )}
      </InputText>
      {children}
      {errorMessage && <ErrorMessage>{errorMessage}</ErrorMessage>}
    </InputLabel>
  );
}

export default ContactField;
