import PropTypes from 'prop-types';

import Modal from 'src/components/Modal';

import {
  AlertButtonCancel,
  AlertButtonConfirm,
  AlertButtonContainer,
  AlertContainer,
  AlertText,
  AlertTitle,
} from './styles';

function Alert({
  buttons = null,
  cancelButtonText = null,
  confirmButtonText,
  isOpen,
  onCancel,
  onConfirm,
  showCancelButton = false,
  text = null,
  title,
}) {
  return (
    <Modal isOpen={isOpen} onClose={onCancel} size="small" withCloseButton={false}>
      <AlertContainer>
        <AlertTitle>{title}</AlertTitle>
        {text && <AlertText>{text}</AlertText>}
        {buttons ? (
          <AlertButtonContainer>{buttons}</AlertButtonContainer>
        ) : (
          <AlertButtonContainer>
            {showCancelButton && <AlertButtonCancel onClick={onCancel}>{cancelButtonText}</AlertButtonCancel>}
            <AlertButtonConfirm onClick={onConfirm}>{confirmButtonText}</AlertButtonConfirm>
          </AlertButtonContainer>
        )}
      </AlertContainer>
    </Modal>
  );
}

Alert.propTypes = {
  buttons: PropTypes.node,
  cancelButtonText: PropTypes.node,
  confirmButtonText: PropTypes.node.isRequired,
  isOpen: PropTypes.bool.isRequired,
  onCancel: PropTypes.func.isRequired,
  onConfirm: PropTypes.func.isRequired,
  showCancelButton: PropTypes.bool,
  text: PropTypes.node,
  title: PropTypes.node.isRequired,
};

export default Alert;
