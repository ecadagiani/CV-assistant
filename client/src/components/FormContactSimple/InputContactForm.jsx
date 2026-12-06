import PropTypes from 'prop-types';
import React, { forwardRef } from 'react';
import { useTranslation } from 'react-i18next';

import Tooltip from 'src/components/Tooltip';

import { ErrorMessage, InputLabel, InputText } from './styles';

const InputContactForm = React.memo(
  forwardRef(({ errorMessage = null, InputComponent, isRequired = true, label, onChange, value, ...rest }, ref) => {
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
        <InputComponent onChange={onChange} ref={ref} value={value} {...rest} />
        {errorMessage && <ErrorMessage>{errorMessage}</ErrorMessage>}
      </InputLabel>
    );
  }),
);

InputContactForm.propTypes = {
  errorMessage: PropTypes.node,
  InputComponent: PropTypes.elementType.isRequired,
  isRequired: PropTypes.bool,
  label: PropTypes.string.isRequired,
  onChange: PropTypes.func.isRequired,
  value: PropTypes.string.isRequired,
};

export default InputContactForm;
