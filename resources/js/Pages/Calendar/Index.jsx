import { useMemo, useState } from 'react';
import { Head } from '@inertiajs/react';
import AppLayout from '../../Layouts/AppLayout';
import {
    MONTH_NAMES,
    addOneHour,
    formatDateDisplay,
    formatMoney,
    getShiftInfo,
    todayISO,
} from '../../utils/formatters';

function getInitialDate(initialMonth) {
    if (initialMonth && /^\d{4}-\d{2}$/.test(initialMonth)) {
        const [yy, mm] = initialMonth.split('-').map(Number);
        if (yy && mm) return new Date(yy, mm - 1, 1);
    }
    const now = new Date();
    return new Date(now.getFullYear(), now.getMonth(), 1);
}

function CalendarView({ history, initialMonth }) {
    const [calViewDate, setCalViewDate] = useState(() => getInitialDate(initialMonth));
    const [selectedDay, setSelectedDay] = useState(null);
    const [openDrawers, setOpenDrawers] = useState({});

    const year = calViewDate.getFullYear();
    const month = calViewDate.getMonth();
    const monthPrefix = `${year}-${String(month + 1).padStart(2, '0')}`;
    const today = todayISO();

    const { byDate, monthMatchesCount, monthCollected } = useMemo(() => {
        const map = {};
        let count = 0;
        let collected = 0;

        history.forEach((m) => {
            if (!m.date) return;
            if (!map[m.date]) map[m.date] = [];
            map[m.date].push(m);
            if (m.date.startsWith(monthPrefix)) {
                count++;
                collected += Number(m.totalCollected) || 0;
            }
        });

        return { byDate: map, monthMatchesCount: count, monthCollected: collected };
    }, [history, monthPrefix]);

    const leadingBlanks = (new Date(year, month, 1).getDay() + 6) % 7;
    const daysInMonth = new Date(year, month + 1, 0).getDate();

    const selectedMatches = selectedDay ? byDate[selectedDay] || [] : [];

    const openDayModal = (iso) => {
        setSelectedDay(iso);
        setOpenDrawers({});
    };

    const toggleDrawer = (matchId) => {
        setOpenDrawers((prev) => ({ ...prev, [matchId]: !prev[matchId] }));
    };

    return (
        <>
            <Head title="Calendario de Partidos" />

            <section id="view-history" className="view active" aria-label="Calendario de partidos jugados">
                <div className="section-top-bar">
                    <div>
                        <span className="eyebrow">Registro Cronológico</span>
                        <h2>Calendario de Partidos</h2>
                        <p className="muted-text">
                            Toca un día marcado para ver la fecha, horario, monto total pagado y los jugadores participantes.
                        </p>
                    </div>
                </div>

                <div className="card calendar-card">
                    <div className="calendar-header">
                        <button
                            id="cal-prev"
                            className="cal-nav-btn"
                            type="button"
                            aria-label="Mes anterior"
                            onClick={() => setCalViewDate(new Date(year, month - 1, 1))}
                        >
                            <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
                                <polyline points="15 18 9 12 15 6" />
                            </svg>
                        </button>
                        <div className="cal-title-wrap">
                            <strong id="cal-month-label">
                                {MONTH_NAMES[month]} {year}
                            </strong>
                            <span id="cal-month-stats">
                                {monthMatchesCount > 0
                                    ? `${monthMatchesCount} partido(s) jugados · ${formatMoney(monthCollected)} cobrado`
                                    : 'Sin partidos registrados este mes'}
                            </span>
                        </div>
                        <button
                            id="cal-next"
                            className="cal-nav-btn"
                            type="button"
                            aria-label="Mes siguiente"
                            onClick={() => setCalViewDate(new Date(year, month + 1, 1))}
                        >
                            <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
                                <polyline points="9 18 15 12 9 6" />
                            </svg>
                        </button>
                    </div>

                    <div className="cal-weekdays" aria-hidden="true">
                        <span>L</span>
                        <span>M</span>
                        <span>X</span>
                        <span>J</span>
                        <span>V</span>
                        <span>S</span>
                        <span>D</span>
                    </div>

                    <div id="calendar-grid" className="calendar-grid">
                        {Array.from({ length: leadingBlanks }).map((_, i) => (
                            <div key={`blank-${i}`} className="cal-cell empty" aria-hidden="true" />
                        ))}

                        {Array.from({ length: daysInMonth }).map((_, idx) => {
                            const day = idx + 1;
                            const iso = `${year}-${String(month + 1).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
                            const hasMatch = Boolean(byDate[iso] && byDate[iso].length > 0);
                            const isToday = iso === today;

                            return (
                                <button
                                    key={iso}
                                    type="button"
                                    className={`cal-cell ${isToday ? 'today' : ''} ${hasMatch ? 'has-match' : ''}`}
                                    disabled={!hasMatch}
                                    aria-label={`${day} de ${MONTH_NAMES[month]}`}
                                    onClick={() => hasMatch && openDayModal(iso)}
                                >
                                    <span className="num">{day}</span>
                                    {hasMatch && (
                                        <span className="cal-dots">
                                            <span className="cal-dot" />
                                        </span>
                                    )}
                                </button>
                            );
                        })}
                    </div>

                    <div className="cal-legend">
                        <span>
                            <i className="leg-dot played" />
                            Día con partido registrado
                        </span>
                    </div>
                </div>
            </section>

            {/* Modal: Detalle de día del calendario */}
            {selectedDay && selectedMatches.length > 0 && (
                <div
                    id="modal-day-detail"
                    className="modal-backdrop"
                    onClick={(e) => {
                        if (e.target === e.currentTarget) setSelectedDay(null);
                    }}
                >
                    <div className="modal-sheet" role="dialog" aria-modal="true" aria-labelledby="day-detail-title">
                        <div className="modal-header">
                            <div>
                                <h3 id="day-detail-title">Fecha: {formatDateDisplay(selectedDay)}</h3>
                                <div id="day-detail-sub" className="history-sub">
                                    {selectedMatches.length === 1
                                        ? '1 partido registrado este día'
                                        : `${selectedMatches.length} partidos registrados este día`}
                                </div>
                            </div>
                            <button
                                className="icon-close"
                                type="button"
                                aria-label="Cerrar"
                                onClick={() => setSelectedDay(null)}
                            >
                                ✕
                            </button>
                        </div>

                        <div id="day-detail-body" className="day-detail-body">
                            {selectedMatches.map((m) => {
                                const shift = getShiftInfo(m.startTime);
                                const start = m.startTime || '20:00';
                                const end = m.endTime || addOneHour(start);
                                const isOpen = Boolean(openDrawers[m.id]);

                                return (
                                    <div key={m.id} className="day-match-block">
                                        <div className="day-match-info">
                                            <h4>{m.venue}</h4>
                                            <div className="day-kv-grid">
                                                <div className="day-kv">
                                                    <span>Fecha</span>
                                                    <strong>{formatDateDisplay(m.date)}</strong>
                                                </div>
                                                <div className="day-kv">
                                                    <span>
                                                        Horario ({shift.icon} {shift.label})
                                                    </span>
                                                    <strong className="num">
                                                        {start} – {end}
                                                    </strong>
                                                </div>
                                                <div className="day-kv">
                                                    <span>Monto total pagado</span>
                                                    <strong className="num" style={{ color: 'var(--green)' }}>
                                                        {formatMoney(m.totalCollected)}
                                                    </strong>
                                                </div>
                                            </div>
                                        </div>

                                        <button
                                            className="btn btn-secondary btn-sm btn-full"
                                            type="button"
                                            onClick={() => toggleDrawer(m.id)}
                                        >
                                            {isOpen
                                                ? `Ocultar jugadores participantes (${m.players.length})`
                                                : `Ver jugadores participantes (${m.players.length})`}
                                        </button>

                                        {isOpen && (
                                            <div className="day-players-drawer">
                                                {m.players.map((p) => (
                                                    <div key={p.id} className="history-player-row">
                                                        <div>
                                                            <strong>{p.friendName}</strong>
                                                            <small>
                                                                {p.status === 'paid'
                                                                    ? `${p.method} · ${p.paidAtTime || ''}`
                                                                    : 'Asistió'}
                                                            </small>
                                                        </div>
                                                        {p.status === 'paid' ? (
                                                            <span className="player-status-badge badge-paid num">
                                                                {formatMoney(p.amount)}
                                                            </span>
                                                        ) : (
                                                            <span className="player-status-badge badge-pending">—</span>
                                                        )}
                                                    </div>
                                                ))}
                                            </div>
                                        )}
                                    </div>
                                );
                            })}
                        </div>

                        <div className="modal-footer">
                            <button
                                className="btn btn-secondary btn-full"
                                type="button"
                                onClick={() => setSelectedDay(null)}
                            >
                                Cerrar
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
        <AppLayout activeTab="calendar">
            <CalendarView {...props} />
        </AppLayout>
    );
}
