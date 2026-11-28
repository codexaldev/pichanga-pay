import { useMemo, useState } from 'react';
import { Head, router, usePage } from '@inertiajs/react';
import AppLayout, { useAppFeedback } from '../../Layouts/AppLayout';
import ProgressStrip from '../../Components/ProgressStrip';
import SixMatchBadge from '../../Components/SixMatchBadge';
import { hasCompletedSix } from '../../utils/formatters';

function FriendsView({ friends }) {
    const { settings } = usePage().props;
    const goal = Math.max(2, Number(settings?.rewardGoal) || 6);
    const { confirm } = useAppFeedback();

    const [search, setSearch] = useState('');
    const [filter, setFilter] = useState('all');
    const [modalOpen, setModalOpen] = useState(false);
    const [editingId, setEditingId] = useState(null);
    const [form, setForm] = useState({
        name: '',
        nick: '',
        phone: '',
        paidSinceReward: 0,
    });

    const constantsCount = useMemo(
        () => friends.filter((f) => hasCompletedSix(f, goal)).length,
        [friends, goal]
    );

    const filteredFriends = useMemo(() => {
        const q = search.trim().toLowerCase();
        return friends
            .filter((f) => {
                if (filter === 'constants' && !hasCompletedSix(f, goal)) return false;
                if (!q) return true;
                return (
                    f.name.toLowerCase().includes(q) ||
                    (f.nick && f.nick.toLowerCase().includes(q))
                );
            })
            .sort(
                (a, b) => (b.paidSinceReward || 0) - (a.paidSinceReward || 0) || a.name.localeCompare(b.name)
            );
    }, [friends, filter, search, goal]);

    const openModal = (friend = null) => {
        setEditingId(friend ? friend.id : null);
        setForm({
            name: friend ? friend.name : '',
            nick: friend ? friend.nick || '' : '',
            phone: friend ? friend.phone || '' : '',
            paidSinceReward: friend ? friend.paidSinceReward || 0 : 0,
        });
        setModalOpen(true);
    };

    const handleSubmit = (e) => {
        e.preventDefault();
        if (!form.name.trim()) return;

        const payload = {
            name: form.name.trim(),
            nick: form.nick.trim(),
            phone: form.phone.trim(),
            paidSinceReward: Math.max(0, Number(form.paidSinceReward) || 0),
        };

        if (editingId) {
            router.put(`/friends/${editingId}`, payload, {
                preserveScroll: true,
                onSuccess: () => setModalOpen(false),
            });
        } else {
            router.post('/friends', payload, {
                preserveScroll: true,
                onSuccess: () => setModalOpen(false),
            });
        }
    };

    const handleDelete = async () => {
        if (!editingId) return;
        const ok = await confirm({
            title: 'Eliminar amigo',
            message: `¿Eliminar a ${form.name} de tu lista?`,
            confirmText: 'Eliminar',
            danger: true,
        });
        if (!ok) return;

        router.delete(`/friends/${editingId}`, {
            preserveScroll: true,
            onSuccess: () => setModalOpen(false),
        });
    };

    return (
        <>
            <Head title="Mis Amigos" />

            <section id="view-friends" className="view active" aria-label="Lista de amigos">
                <div className="section-top-bar">
                    <div>
                        <span className="eyebrow">Plantel del Grupo</span>
                        <h2>Mis Amigos</h2>
                        <p className="muted-text">
                            Control de partidos jugados y etiqueta informativa al completar {goal} partidos.
                        </p>
                    </div>
                    <button
                        id="btn-new-friend"
                        className="btn btn-primary btn-sm"
                        type="button"
                        onClick={() => openModal(null)}
                    >
                        + Nuevo
                    </button>
                </div>

                <div className="search-box">
                    <svg className="search-ico" viewBox="0 0 24 24" width="17" height="17" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                        <circle cx="11" cy="11" r="8" />
                        <line x1="21" y1="21" x2="16.65" y2="16.65" />
                    </svg>
                    <input
                        id="input-search-friend"
                        type="search"
                        placeholder="Buscar por nombre o apodo..."
                        value={search}
                        onChange={(e) => setSearch(e.target.value)}
                    />
                </div>

                <div className="filter-chips" role="tablist" aria-label="Filtrar amigos">
                    <button
                        className={`chip ${filter === 'all' ? 'active' : ''}`}
                        type="button"
                        onClick={() => setFilter('all')}
                    >
                        Todos ({friends.length})
                    </button>
                    <button
                        className={`chip ${filter === 'constants' ? 'active' : ''}`}
                        type="button"
                        onClick={() => setFilter('constants')}
                    >
                        Completó {goal} partidos ({constantsCount})
                    </button>
                </div>

                <div id="friends-list" className="friends-list">
                    {filteredFriends.length === 0 ? (
                        <div className="empty-state">
                            <strong>Sin amigos en esta vista</strong>
                            <p>Toca "+ Nuevo" para registrar a los integrantes de tu pichanga.</p>
                        </div>
                    ) : (
                        filteredFriends.map((f) => {
                            const completed = hasCompletedSix(f, goal);
                            return (
                                <article key={f.id} className={`friend-card ${completed ? 'has-reward' : ''}`}>
                                    <div className="friend-card-head">
                                        <div>
                                            <div className="player-name-line">
                                                <strong>
                                                    {f.name}{' '}
                                                    {f.nick && <span className="player-nick">({f.nick})</span>}
                                                </strong>
                                                <SixMatchBadge friend={f} goal={goal} />
                                            </div>
                                            <div className="friend-meta-row">
                                                <span>Jugados totales: {f.totalPlayed || 0}</span>
                                                <span>Pagados totales: {f.totalPaid || 0}</span>
                                            </div>
                                        </div>
                                        <button
                                            className="text-btn"
                                            type="button"
                                            onClick={() => openModal(f)}
                                        >
                                            Editar
                                        </button>
                                    </div>

                                    <ProgressStrip totalPlayed={f.totalPlayed || 0} goal={goal} />
                                </article>
                            );
                        })
                    )}
                </div>
            </section>

            {/* Modal: Crear / Editar Amigo */}
            {modalOpen && (
                <div
                    id="modal-friend"
                    className="modal-backdrop"
                    onClick={(e) => {
                        if (e.target === e.currentTarget) setModalOpen(false);
                    }}
                >
                    <div className="modal-sheet" role="dialog" aria-modal="true" aria-labelledby="friend-modal-title">
                        <div className="modal-header">
                            <h3 id="friend-modal-title">{editingId ? 'Editar amigo' : 'Nuevo amigo'}</h3>
                            <button
                                className="icon-close"
                                type="button"
                                aria-label="Cerrar"
                                onClick={() => setModalOpen(false)}
                            >
                                ✕
                            </button>
                        </div>

                        <form id="form-friend" className="modal-form" onSubmit={handleSubmit}>
                            <label className="field">
                                <span>Nombre *</span>
                                <input
                                    id="friend-name"
                                    type="text"
                                    required
                                    placeholder="Ej: Carlos Mendoza"
                                    value={form.name}
                                    onChange={(e) => setForm((p) => ({ ...p, name: e.target.value }))}
                                />
                            </label>
                            <label className="field">
                                <span>Apodo (opcional)</span>
                                <input
                                    id="friend-nick"
                                    type="text"
                                    placeholder="Ej: El Flaco"
                                    value={form.nick}
                                    onChange={(e) => setForm((p) => ({ ...p, nick: e.target.value }))}
                                />
                            </label>
                            <label className="field">
                                <span>WhatsApp / Celular (opcional)</span>
                                <input
                                    id="friend-phone"
                                    type="tel"
                                    inputMode="tel"
                                    placeholder="Ej: 987654321"
                                    value={form.phone}
                                    onChange={(e) => setForm((p) => ({ ...p, phone: e.target.value }))}
                                />
                            </label>
                            <label className="field">
                                <span>Partidos jugados acumulados</span>
                                <input
                                    id="friend-paid-progress"
                                    type="number"
                                    min="0"
                                    max="999"
                                    inputMode="numeric"
                                    value={form.paidSinceReward}
                                    onChange={(e) => setForm((p) => ({ ...p, paidSinceReward: e.target.value }))}
                                />
                                <small className="field-hint">
                                    Al llegar a {goal} partidos aparecerá la etiqueta informativa "Completó {goal} partidos".
                                </small>
                            </label>

                            <div className="modal-footer-split">
                                {editingId && (
                                    <button
                                        id="btn-delete-friend"
                                        className="btn btn-danger"
                                        type="button"
                                        onClick={handleDelete}
                                    >
                                        Eliminar
                                    </button>
                                )}
                                <button className="btn btn-primary" type="submit">
                                    Guardar amigo
                                </button>
                            </div>
                        </form>
                    </div>
                </div>
            )}
        </>
    );
}

export default function Index(props) {
    return (
        <AppLayout activeTab="friends">
            <FriendsView {...props} />
        </AppLayout>
    );
}
