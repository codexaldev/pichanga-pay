import { useEffect, useMemo, useState } from 'react';
import { Head, router, usePage } from '@inertiajs/react';
import AppLayout, { useAppFeedback } from '../../Layouts/AppLayout';
import ProgressStrip from '../../Components/ProgressStrip';
import SixMatchBadge from '../../Components/SixMatchBadge';
import {
    addOneHour,
    formatDateDisplay,
    formatMoney,
    formatTimeRange,
    getShiftInfo,
    hasCompletedSix,
    todayISO,
} from '../../utils/formatters';

function MatchView({ currentMatch, friends, venues }) {
    const { settings } = usePage().props;
    const goal = Math.max(2, Number(settings?.rewardGoal) || 6);
    const { confirm, showToast } = useAppFeedback();

    const [metaOpen, setMetaOpen] = useState(false);
    const [pickerOpen, setPickerOpen] = useState(false);
    const [matchFilter, setMatchFilter] = useState('all');
    const [quickName, setQuickName] = useState('');

    const [metaForm, setMetaForm] = useState({
        venue: currentMatch.venue || '',
        date: currentMatch.date || todayISO(),
        startTime: currentMatch.startTime || '20:00',
        endTime: currentMatch.endTime || addOneHour(currentMatch.startTime),
        fieldCost: currentMatch.fieldCost ?? settings.defaultFieldCost,
        feePerPlayer: currentMatch.feePerPlayer ?? settings.defaultFee,
    });

    useEffect(() => {
        setMetaForm({
            venue: currentMatch.venue || '',
            date: currentMatch.date || todayISO(),
            startTime: currentMatch.startTime || '20:00',
            endTime: currentMatch.endTime || addOneHour(currentMatch.startTime),
            fieldCost: currentMatch.fieldCost ?? settings.defaultFieldCost,
            feePerPlayer: currentMatch.feePerPlayer ?? settings.defaultFee,
        });
    }, [
        currentMatch.id,
        currentMatch.venue,
        currentMatch.date,
        currentMatch.startTime,
        currentMatch.endTime,
        currentMatch.fieldCost,
        currentMatch.feePerPlayer,
        settings.defaultFieldCost,
        settings.defaultFee,
    ]);

    const friendMap = useMemo(() => {
        const map = new Map();
        friends.forEach((f) => map.set(f.id, f));
        return map;
    }, [friends]);

    const activePlayers = useMemo(
        () => currentMatch.players.filter((p) => friendMap.has(p.friendId)),
        [currentMatch.players, friendMap]
    );

    const selectedIds = useMemo(() => new Set(activePlayers.map((p) => p.friendId)), [activePlayers]);

    const stats = useMemo(() => {
        let collected = 0;
        let pendingSum = 0;
        let paidCount = 0;
        let pendingCount = 0;
        let completedSixCount = 0;

        activePlayers.forEach((p) => {
            const f = friendMap.get(p.friendId);
            if (hasCompletedSix(f, goal)) completedSixCount++;
            if (p.status === 'paid') {
                collected += Number(p.amount) || 0;
                paidCount++;
            } else {
                pendingSum += Number(p.amount) || 0;
                pendingCount++;
            }
        });

        const diff = collected - (Number(currentMatch.fieldCost) || 0);
        return { collected, pendingSum, paidCount, pendingCount, completedSixCount, diff };
    }, [activePlayers, friendMap, goal, currentMatch.fieldCost]);

    const filteredPlayers = useMemo(() => {
        return activePlayers.filter((p) => {
            const f = friendMap.get(p.friendId);
            if (matchFilter === 'pending') return p.status === 'pending';
            if (matchFilter === 'paid') return p.status === 'paid';
            if (matchFilter === 'constants') return hasCompletedSix(f, goal);
            return true;
        });
    }, [activePlayers, friendMap, matchFilter, goal]);

    const sortedFriendsForPicker = useMemo(() => {
        return [...friends].sort(
            (a, b) => (b.paidSinceReward || 0) - (a.paidSinceReward || 0) || a.name.localeCompare(b.name)
        );
    }, [friends]);

    const shift = getShiftInfo(currentMatch.startTime);

    const handleSaveMeta = () => {
        router.patch(
            '/match',
            {
                venue: metaForm.venue.trim() || 'Cancha por definir',
                date: metaForm.date || todayISO(),
                startTime: metaForm.startTime || '20:00',
                endTime: metaForm.endTime || addOneHour(metaForm.startTime),
                fieldCost: Math.max(0, Number(metaForm.fieldCost) || 0),
                feePerPlayer: Math.max(0, Number(metaForm.feePerPlayer) || 0),
                saveVenue: true,
            },
            {
                preserveScroll: true,
                onSuccess: () => {
                    setMetaOpen(false);
                    showToast('Datos del partido guardados');
                },
            }
        );
    };

    const handleDivideCost = () => {
        if (activePlayers.length === 0) {
            showToast('Primero agrega asistentes al partido');
            return;
        }
        const costoCancha = Math.max(0, Number(metaForm.fieldCost) || 0);
        const cuotaRedondeada = Math.ceil((costoCancha / activePlayers.length) * 10 - 1e-9) / 10;
        const cuotaFinal = Number(cuotaRedondeada.toFixed(1));
        setMetaForm((prev) => ({ ...prev, fieldCost: costoCancha, feePerPlayer: cuotaFinal }));

        router.post(
            '/match/divide',
            { fieldCost: costoCancha },
            { preserveScroll: true }
        );
    };

    const handleTogglePlayer = (friendId) => {
        router.post(`/match/players/${friendId}/toggle`, {}, { preserveScroll: true });
    };

    const handleQuickAdd = (e) => {
        e.preventDefault();
        const trimmed = quickName.trim();
        if (!trimmed) return;
        router.post(
            '/match/players/quick-add',
            { name: trimmed },
            {
                preserveScroll: true,
                onSuccess: () => setQuickName(''),
            }
        );
    };

    const handlePay = (friendId, method) => {
        router.post(`/match/players/${friendId}/pay`, { method }, { preserveScroll: true });
    };

    const handleRemove = (friendId) => {
        router.delete(`/match/players/${friendId}`, { preserveScroll: true });
    };

    const handleFinishMatch = async () => {
        if (activePlayers.length === 0) return;
        const confirmMsg =
            stats.pendingCount > 0
                ? `Hay ${stats.pendingCount} jugador(es) sin marcar como pagados. ¿Cerrar el partido y guardarlo en el calendario?`
                : '¿Cerrar este partido y guardarlo en el calendario?';

        const ok = await confirm({
            title: 'Cerrar partido',
            message: confirmMsg,
            confirmText: 'Guardar partido',
        });
        if (!ok) return;

        router.post('/match/finish');
    };

    return (
        <>
            <Head title="Cobro Hoy" />

            <section id="view-match" className="view active" aria-label="Cobro del partido actual">
                {/* Datos de la cancha y horario */}
                <div className="card match-setup-card">
                    <div className="card-head-row">
                        <div>
                            <span className="eyebrow">Jornada Activa</span>
                            <h2>Partido de Hoy</h2>
                        </div>
                        <button
                            id="btn-toggle-match-meta"
                            className="ghost-action-btn"
                            type="button"
                            onClick={() => setMetaOpen((prev) => !prev)}
                        >
                            {metaOpen ? 'Ocultar' : 'Configurar'}
                        </button>
                    </div>

                    <div id="match-meta-summary" className="match-meta-summary">
                        <span className="meta-pill">{currentMatch.venue || 'Sin cancha'}</span>
                        <span className="meta-pill">
                            {formatDateDisplay(currentMatch.date)} · {formatTimeRange(currentMatch.startTime, currentMatch.endTime)}
                        </span>
                        <span className={`meta-pill ${shift.cls}`}>
                            {shift.icon} {shift.label}
                        </span>
                        <span className="meta-pill accent">Cuota: {formatMoney(currentMatch.feePerPlayer)}</span>
                        <span className="meta-pill">Cancha: {formatMoney(currentMatch.fieldCost)}</span>
                    </div>

                    {metaOpen && (
                        <div id="match-meta-form" className="match-meta-form">
                            <div className="form-grid-2">
                                <label className="field span-2">
                                    <span>Cancha / Gras sintético</span>
                                    <input
                                        id="input-venue"
                                        type="text"
                                        list="venue-suggestions"
                                        placeholder="Ej: Gras Los Olivos - Cancha 2"
                                        value={metaForm.venue}
                                        onChange={(e) => setMetaForm((p) => ({ ...p, venue: e.target.value }))}
                                    />
                                    <datalist id="venue-suggestions">
                                        {venues.map((v) => (
                                            <option key={v} value={v} />
                                        ))}
                                    </datalist>
                                </label>
                                <label className="field span-2">
                                    <span>Fecha del partido</span>
                                    <input
                                        id="input-date"
                                        type="date"
                                        value={metaForm.date}
                                        onChange={(e) => setMetaForm((p) => ({ ...p, date: e.target.value }))}
                                    />
                                </label>
                                <label className="field">
                                    <span>Hora de inicio</span>
                                    <input
                                        id="input-start-time"
                                        type="time"
                                        value={metaForm.startTime}
                                        onChange={(e) => setMetaForm((p) => ({ ...p, startTime: e.target.value }))}
                                    />
                                </label>
                                <label className="field">
                                    <span>Hora de fin</span>
                                    <input
                                        id="input-end-time"
                                        type="time"
                                        value={metaForm.endTime}
                                        onChange={(e) => setMetaForm((p) => ({ ...p, endTime: e.target.value }))}
                                    />
                                </label>
                                <label className="field">
                                    <span>Costo cancha (S/)</span>
                                    <input
                                        id="input-field-cost"
                                        type="number"
                                        min="0"
                                        step="0.1"
                                        inputMode="decimal"
                                        value={metaForm.fieldCost}
                                        onChange={(e) => setMetaForm((p) => ({ ...p, fieldCost: e.target.value }))}
                                    />
                                </label>
                                <label className="field">
                                    <span>Cuota x jugador (S/)</span>
                                    <input
                                        id="input-fee"
                                        type="number"
                                        min="0"
                                        step="0.1"
                                        inputMode="decimal"
                                        value={metaForm.feePerPlayer}
                                        onChange={(e) => setMetaForm((p) => ({ ...p, feePerPlayer: e.target.value }))}
                                    />
                                </label>
                            </div>
                            <div className="meta-form-actions">
                                <button
                                    id="btn-calc-fee"
                                    className="btn btn-ghost btn-sm"
                                    type="button"
                                    onClick={handleDivideCost}
                                >
                                    Dividir cancha
                                </button>
                                <button
                                    id="btn-close-meta"
                                    className="btn btn-primary btn-sm"
                                    type="button"
                                    onClick={handleSaveMeta}
                                >
                                    Guardar datos
                                </button>
                            </div>
                            <div className="codexal-signature">
                                <img src="/codexal-logo.jpg" alt="CODEXAL" className="codexal-signature-logo" />
                                <span>
                                    Desarrollado por <strong className="codexal-brand">CODEXAL</strong>
                                </span>
                            </div>
                        </div>
                    )}
                </div>

                {/* KPIs de cobro en vivo */}
                <div className="stats-grid-3">
                    <div className="stat-box stat-green">
                        <span className="stat-label">Cobrado</span>
                        <strong id="stat-collected" className="num">
                            {formatMoney(stats.collected)}
                        </strong>
                        <small id="stat-paid-count">{stats.paidCount} pagaron</small>
                    </div>
                    <div className="stat-box stat-red">
                        <span className="stat-label">Falta cobrar</span>
                        <strong id="stat-pending" className="num">
                            {formatMoney(stats.pendingSum)}
                        </strong>
                        <small id="stat-pending-count">{stats.pendingCount} faltan</small>
                    </div>
                    <div className="stat-box stat-gold">
                        <span className="stat-label">Balance cancha</span>
                        <strong id="stat-balance" className="num">
                            {stats.diff >= 0 ? `+${formatMoney(stats.diff)}` : `-${formatMoney(Math.abs(stats.diff))}`}
                        </strong>
                        <small id="stat-constant-count">
                            {stats.completedSixCount} con {goal} partidos
                        </small>
                    </div>
                </div>

                {/* Barra de acciones */}
                <div className="roster-toolbar">
                    <button
                        id="btn-open-picker"
                        className="btn btn-primary btn-full"
                        type="button"
                        onClick={() => setPickerOpen(true)}
                    >
                        <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
                            <path d="M16 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2" />
                            <circle cx="8.5" cy="7" r="4" />
                            <line x1="20" y1="8" x2="20" y2="14" />
                            <line x1="23" y1="11" x2="17" y2="11" />
                        </svg>
                        Elegir asistentes
                    </button>
                </div>

                {/* Filtros de cobro */}
                <div className="filter-chips" role="tablist" aria-label="Filtrar jugadores del partido">
                    <button
                        className={`chip ${matchFilter === 'all' ? 'active' : ''}`}
                        type="button"
                        onClick={() => setMatchFilter('all')}
                    >
                        Todos ({activePlayers.length})
                    </button>
                    <button
                        className={`chip ${matchFilter === 'pending' ? 'active' : ''}`}
                        type="button"
                        onClick={() => setMatchFilter('pending')}
                    >
                        Faltan ({stats.pendingCount})
                    </button>
                    <button
                        className={`chip ${matchFilter === 'paid' ? 'active' : ''}`}
                        type="button"
                        onClick={() => setMatchFilter('paid')}
                    >
                        Pagaron ({stats.paidCount})
                    </button>
                    <button
                        className={`chip ${matchFilter === 'constants' ? 'active' : ''}`}
                        type="button"
                        onClick={() => setMatchFilter('constants')}
                    >
                        {goal} partidos ({stats.completedSixCount})
                    </button>
                </div>

                {/* Lista de cobro */}
                <div id="match-players-list" className="player-cards-list">
                    {activePlayers.length === 0 ? (
                        <div className="empty-state">
                            <strong>Sin asistentes para hoy</strong>
                            <p>
                                Toca <b>"Elegir asistentes"</b> para seleccionar quiénes juegan y cobrar en efectivo o Yape/Plin.
                            </p>
                        </div>
                    ) : filteredPlayers.length === 0 ? (
                        <div className="empty-state">
                            <strong>Sin jugadores en este filtro</strong>
                            <p>Cambia el filtro superior para ver a los demás asistentes.</p>
                        </div>
                    ) : (
                        filteredPlayers.map((p) => {
                            const f = friendMap.get(p.friendId);
                            if (!f) return null;

                            return (
                                <article key={p.friendId} className={`player-card status-${p.status}`}>
                                    <div className="player-card-top">
                                        <div className="player-name-line">
                                            <strong>
                                                {f.name}{' '}
                                                {f.nick && <span className="player-nick">({f.nick})</span>}
                                            </strong>
                                            <SixMatchBadge friend={f} goal={goal} />
                                        </div>
                                        {p.status === 'paid' ? (
                                            <span className="player-status-badge badge-paid num">
                                                Pagó {formatMoney(p.amount)}
                                            </span>
                                        ) : (
                                            <span className="player-status-badge badge-pending num">
                                                Falta {formatMoney(p.amount)}
                                            </span>
                                        )}
                                    </div>

                                    <ProgressStrip totalPlayed={f.totalPlayed || 0} goal={goal} />

                                    {p.status === 'paid' && (
                                        <div className="payment-stamp">
                                            Pagado el <strong>{p.paidAtDate}</strong> a las <strong>{p.paidAtTime}</strong> · {p.method}
                                        </div>
                                    )}

                                    <div className="pay-actions-row">
                                        <button
                                            className={`pay-btn cash ${p.status === 'paid' && p.method === 'Efectivo' ? 'selected' : ''}`}
                                            type="button"
                                            onClick={() => handlePay(f.id, 'Efectivo')}
                                        >
                                            Efectivo
                                        </button>
                                        <button
                                            className={`pay-btn yape ${p.status === 'paid' && p.method === 'Yape/Plin' ? 'selected' : ''}`}
                                            type="button"
                                            onClick={() => handlePay(f.id, 'Yape/Plin')}
                                        >
                                            Yape / Plin
                                        </button>
                                        <button
                                            className="pay-btn remove-btn"
                                            type="button"
                                            title="Quitar del partido"
                                            onClick={() => handleRemove(f.id)}
                                        >
                                            ✕
                                        </button>
                                    </div>
                                </article>
                            );
                        })
                    )}
                </div>

                {/* Botón finalizar partido */}
                {activePlayers.length > 0 && (
                    <div id="finish-match-bar" className="finish-bar">
                        <button
                            id="btn-finish-match"
                            className="btn btn-finish"
                            type="button"
                            onClick={handleFinishMatch}
                        >
                            Cerrar Partido y Guardar en Calendario
                        </button>
                        <p id="finish-hint" className="finish-hint">
                            Guarda el partido en el calendario y suma +1 partido a cada jugador que pagó hoy.
                        </p>
                    </div>
                )}
            </section>

            {/* Modal: Seleccionar jugadores */}
            {pickerOpen && (
                <div
                    id="modal-picker"
                    className="modal-backdrop"
                    onClick={(e) => {
                        if (e.target === e.currentTarget) setPickerOpen(false);
                    }}
                >
                    <div className="modal-sheet" role="dialog" aria-modal="true" aria-labelledby="picker-title">
                        <div className="modal-header">
                            <h3 id="picker-title">Asistentes del partido</h3>
                            <button
                                className="icon-close"
                                type="button"
                                aria-label="Cerrar"
                                onClick={() => setPickerOpen(false)}
                            >
                                ✕
                            </button>
                        </div>

                        <form className="quick-add-row" onSubmit={handleQuickAdd}>
                            <input
                                id="picker-quick-name"
                                type="text"
                                placeholder="Agregar amigo nuevo rápido..."
                                value={quickName}
                                onChange={(e) => setQuickName(e.target.value)}
                            />
                            <button id="btn-picker-quick-add" className="btn btn-primary btn-sm" type="submit">
                                +
                            </button>
                        </form>

                        <div id="picker-list" className="picker-list">
                            {sortedFriendsForPicker.length === 0 ? (
                                <p className="muted-text" style={{ textAlign: 'center', padding: '1rem' }}>
                                    No tienes amigos aún. Escribe un nombre arriba y toca +.
                                </p>
                            ) : (
                                sortedFriendsForPicker.map((f) => {
                                    const isSel = selectedIds.has(f.id);
                                    const count = f.paidSinceReward || 0;
                                    return (
                                        <div
                                            key={f.id}
                                            className={`picker-item ${isSel ? 'selected' : ''}`}
                                            onClick={() => handleTogglePlayer(f.id)}
                                        >
                                            <div className="picker-left">
                                                <span className="picker-check">{isSel ? '✓' : ''}</span>
                                                <div>
                                                    <strong>{f.name}</strong>
                                                    {f.nick && <div className="player-nick">{f.nick}</div>}
                                                </div>
                                            </div>
                                            {count >= goal ? (
                                                <span className="constant-tag">Completó {goal} partidos</span>
                                            ) : (
                                                <span className="muted-text num">
                                                    {count}/{goal}
                                                </span>
                                            )}
                                        </div>
                                    );
                                })
                            )}
                        </div>

                        <div className="modal-footer">
                            <button
                                className="btn btn-primary btn-full"
                                type="button"
                                onClick={() => setPickerOpen(false)}
                            >
                                Confirmar lista ({selectedIds.size})
                            </button>
                        </div>
                    </div>
                </div>
            )}
        </>
    );
}

export default function Index(props) {
    return (
        <AppLayout activeTab="match">
            <MatchView {...props} />
        </AppLayout>
    );
}
