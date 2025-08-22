import React from "react";
import "./confirmation-modal.css"; 

const ConfirmationModal = ({ message, onConfirm, onCancel, isLoading }) => {
  return (
    <div className="confirmation-modal-overlay">
      <div className="confirmation-modal-popup">
        <button
          className="confirmation-modal__close-button"
          onClick={onCancel}
          aria-label="Close"
          disabled={isLoading}
        >
          &times;
        </button>
        <p className="confirmation-modal__message">{message}</p>
        <div className="confirmation-modal__buttons">
          <button
            onClick={onConfirm}
            className="confirmation-modal__confirm-button"
            disabled={isLoading}
          >
            {isLoading ? (
              <>
                <span className="confirmation-modal__spinner"></span> Confirming...
              </>
            ) : (
              "Yes"
            )}
          </button>
          <button
            onClick={onCancel}
            className="confirmation-modal__cancel-button"
            disabled={isLoading}
          >
            No
          </button>
        </div>
      </div>
    </div>
  );
};

export default ConfirmationModal;