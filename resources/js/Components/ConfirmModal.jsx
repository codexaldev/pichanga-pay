import { useEffect, useRef } from 'react';

export default function ConfirmModal({ state, onResolve }) {
    const okBtnRef = useRef(null);

    useEffect(() => {
        if (!state) return;
        okBtnRef.current?.focus();

        const onKeyDown = (e) => {
            if (e.key === 'Escape') onResolve(false);
        };
        document.addEventListener('keydown', onKeyDown);
        return () => document.removeEventListener('keydown', onKeyDown);
    }, [state, onResolve]);

    if (!state) return null;

    return (
        <div
            id="modal-confirm"
            className="modal-backdrop modal-backdrop-center"
            onClick={(e) => {
                if (e.target === e.currentTarget) onResolve(false);
            }}
        >
            <div
                className="confirm-dialog"
                role="alertdialog"
                aria-modal="true"
                aria-labelledby="confirm-title"
                aria-describedby="confirm-message"
            >
                <h3 id="confirm-title">{state.title || 'Confirmar acción'}</h3>
                <p id="confirm-message" className="confirm-message">
                    {state.message}
                </p>
                <div className="confirm-actions">
                    {!state.hideCancel && (
                        <button
                            id="btn-confirm-cancel"
                            className="btn btn-secondary"
                            type="button"
                            onClick={() => onResolve(false)}
                        >
                            {state.cancelText || 'Cancelar'}
                        </button>
                    )}
                    <button
                        ref={okBtnRef}
                        id="btn-confirm-ok"
                        className={`btn ${state.danger ? 'btn-danger' : 'btn-primary'}`}
                        type="button"
                        onClick={() => onResolve(true)}
                    >
                        {state.confirmText || 'Confirmar'}
                    </button>
                </div>
            </div>
        </div>
    );
}
