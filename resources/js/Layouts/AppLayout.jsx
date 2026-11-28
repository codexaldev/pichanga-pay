import { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react';
import { Link, usePage } from '@inertiajs/react';
import ConfirmModal from '../Components/ConfirmModal';

const FeedbackContext = createContext({
    showToast: () => {},
    confirm: async () => false,
});

export function useAppFeedback() {
    return useContext(FeedbackContext);
}

export default function AppLayout({ activeTab = 'match', children }) {
    const { flash } = usePage().props;
    const [toastMsg, setToastMsg] = useState('');
    const [toastVisible, setToastVisible] = useState(false);
    const toastTimerRef = useRef(null);

    const [confirmState, setConfirmState] = useState(null);
    const confirmResolverRef = useRef(null);

    const [installPrompt, setInstallPrompt] = useState(null);

    const showToast = useCallback((msg) => {
        if (!msg) return;
        setToastMsg(msg);
        setToastVisible(true);
        if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
        toastTimerRef.current = setTimeout(() => setToastVisible(false), 2600);
    }, []);

    useEffect(() => {
        if (flash?.toast) {
            showToast(flash.toast);
        }
    }, [flash?.toast, flash?.toastId, showToast]);

    useEffect(() => {
        const handler = (e) => {
            e.preventDefault();
            setInstallPrompt(e);
        };
        window.addEventListener('beforeinstallprompt', handler);
        return () => window.removeEventListener('beforeinstallprompt', handler);
    }, []);

    const handleInstallClick = async () => {
        if (!installPrompt) return;
        installPrompt.prompt();
        await installPrompt.userChoice;
        setInstallPrompt(null);
    };

    const resolveConfirm = useCallback((result) => {
        setConfirmState(null);
        const resolver = confirmResolverRef.current;
        confirmResolverRef.current = null;
        if (resolver) resolver(result);
    }, []);

    const confirm = useCallback(
        (options) => {
            if (confirmResolverRef.current) {
                confirmResolverRef.current(false);
                confirmResolverRef.current = null;
            }
            setConfirmState(options);
            return new Promise((resolve) => {
                confirmResolverRef.current = resolve;
            });
        },
        []
    );

    return (
        <FeedbackContext.Provider value={{ showToast, confirm }}>
            <div className="app-shell">
                <header className="topbar">
                    <div className="topbar-brand">
                        <img src="/codexal-logo.jpg" alt="CODEXAL" className="topbar-icon" />
                        <div>
                            <h1>PichangaPay</h1>
                        </div>
                    </div>
                    <div className="topbar-right">
                        {installPrompt && (
                            <button
                                id="btn-install-pwa"
                                className="pill-btn pill-gold"
                                type="button"
                                onClick={handleInstallClick}
                            >
                                Instalar
                            </button>
                        )}
                    </div>
                </header>

                <main className="main-content">{children}</main>

                <nav className="bottom-nav" aria-label="Navegación principal">
                    <Link href="/" className={`nav-tab ${activeTab === 'match' ? 'active' : ''}`}>
                        <svg viewBox="0 0 24 24" width="21" height="21" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round">
                            <circle cx="12" cy="12" r="10" />
                            <path d="M12 6l3 2.2-1.1 3.6h-3.8L9 8.2 12 6z" />
                            <path d="M12 2v4M21.5 9l-6.5 1.2M2.5 9l6.5 1.2M18 20l-4.1-8.2M6 20l4.1-8.2" />
                        </svg>
                        <span>Cobro Hoy</span>
                    </Link>

                    <Link href="/amigos" className={`nav-tab ${activeTab === 'friends' ? 'active' : ''}`}>
                        <svg viewBox="0 0 24 24" width="21" height="21" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round">
                            <path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2" />
                            <circle cx="9" cy="7" r="4" />
                            <path d="M23 21v-2a4 4 0 0 0-3-3.87" />
                            <path d="M16 3.13a4 4 0 0 1 0 7.75" />
                        </svg>
                        <span>Amigos</span>
                    </Link>

                    <Link href="/calendario" className={`nav-tab ${activeTab === 'calendar' ? 'active' : ''}`}>
                        <svg viewBox="0 0 24 24" width="21" height="21" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round">
                            <rect x="3" y="4" width="18" height="18" rx="2" />
                            <line x1="16" y1="2" x2="16" y2="6" />
                            <line x1="8" y1="2" x2="8" y2="6" />
                            <line x1="3" y1="10" x2="21" y2="10" />
                        </svg>
                        <span>Calendario</span>
                    </Link>

                    <Link href="/ajustes" className={`nav-tab ${activeTab === 'settings' ? 'active' : ''}`}>
                        <svg viewBox="0 0 24 24" width="21" height="21" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round">
                            <circle cx="12" cy="12" r="3" />
                            <path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 1 1-4 0v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 1 1-2.83-2.83l-.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 1 1 0-4h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06a1.65 1.65 0 0 0 1.82.33H9a1.65 1.65 0 0 0 1-1.51V3a2 2 0 1 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82V9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 1 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1z" />
                        </svg>
                        <span>Ajustes</span>
                    </Link>
                </nav>
            </div>

            <ConfirmModal state={confirmState} onResolve={resolveConfirm} />

            <div id="toast" className={`toast ${toastVisible ? 'show' : ''}`} role="status" aria-live="polite">
                {toastMsg}
            </div>
        </FeedbackContext.Provider>
    );
}
