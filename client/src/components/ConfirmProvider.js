import React, { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react';
import './ConfirmProvider.css';

const ConfirmContext = createContext(null);

// const confirm = useConfirm();
// const ok = await confirm({ title: 'Delete member?', message: '...', confirmText: 'Delete', danger: true });
// if (!ok) return;
export const useConfirm = () => {
  const confirm = useContext(ConfirmContext);
  if (!confirm) throw new Error('useConfirm must be used within a ConfirmProvider');
  return confirm;
};

export const ConfirmProvider = ({ children }) => {
  const [dialog, setDialog] = useState(null); // { options, resolve }
  const cancelRef = useRef(null);

  // returns a Promise<boolean> that resolves when the user clicks a button
  const confirm = useCallback(
    (options) => new Promise((resolve) => setDialog({ options, resolve })),
    []
  );

  const close = useCallback(
    (result) => {
      if (dialog) dialog.resolve(result);
      setDialog(null);
    },
    [dialog]
  );

  // Escape closes the dialog; focus starts on "Cancel" so Enter can't delete by accident
  useEffect(() => {
    if (!dialog) return undefined;
    if (cancelRef.current) cancelRef.current.focus();
    const onKey = (e) => {
      if (e.key === 'Escape') close(false);
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [dialog, close]);

  const options = dialog ? dialog.options : {};

  return (
    <ConfirmContext.Provider value={confirm}>
      {children}
      {dialog && (
        <div className="confirm-overlay" onClick={() => close(false)}>
          <div
            className="confirm-dialog"
            role="alertdialog"
            aria-modal="true"
            aria-labelledby="confirm-title"
            aria-describedby="confirm-message"
            onClick={(e) => e.stopPropagation()}
          >
            <h3 id="confirm-title">{options.title || 'Are you sure?'}</h3>
            {options.message && <p id="confirm-message">{options.message}</p>}
            <div className="confirm-actions">
              <button type="button" ref={cancelRef} className="confirm-btn confirm-cancel" onClick={() => close(false)}>
                {options.cancelText || 'Cancel'}
              </button>
              <button
                type="button"
                className={`confirm-btn ${options.danger ? 'confirm-danger' : 'confirm-ok'}`}
                onClick={() => close(true)}
              >
                {options.confirmText || 'Confirm'}
              </button>
            </div>
          </div>
        </div>
      )}
    </ConfirmContext.Provider>
  );
};
