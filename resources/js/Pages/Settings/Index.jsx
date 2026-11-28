import { useEffect, useState } from 'react';
import { Head, router, usePage } from '@inertiajs/react';
import AppLayout, { useAppFeedback } from '../../Layouts/AppLayout';

function SettingsView() {
    const { settings } = usePage().props;
    const { confirm } = useAppFeedback();

    const [form, setForm] = useState({
        defaultFee: settings.defaultFee ?? 10,
        defaultFieldCost: settings.defaultFieldCost ?? 120,
        rewardGoal: settings.rewardGoal ?? 6,
    });

    useEffect(() => {
        setForm({
            defaultFee: settings.defaultFee ?? 10,
            defaultFieldCost: settings.defaultFieldCost ?? 120,
            rewardGoal: settings.rewardGoal ?? 6,
        });
    }, [settings.defaultFee, settings.defaultFieldCost, settings.rewardGoal]);

    const handleSaveSettings = (e) => {
        e.preventDefault();
        router.put(
            '/settings',
            {
                defaultFee: Math.max(0, Number(form.defaultFee) || 10),
                defaultFieldCost: Math.max(0, Number(form.defaultFieldCost) || 120),
                rewardGoal: Math.max(2, Math.min(20, Number(form.rewardGoal) || 6)),
            },
            { preserveScroll: true }
        );
    };

    const handleResetCycle = async () => {
        const ok = await confirm({
            title: 'Reiniciar ciclo',
            message: '¿Reiniciar a 0/6 el contador del ciclo actual para todos tus amigos? (El calendario no se borra).',
            confirmText: 'Reiniciar',
            danger: true,
        });
        if (!ok) return;
        router.post('/settings/reset-cycle', {}, { preserveScroll: true });
    };

    const handleImport = (e) => {
        const file = e.target.files?.[0];
        if (!file) return;
        router.post(
            '/settings/import',
            { backup: file },
            { forceFormData: true, preserveScroll: true }
        );
        e.target.value = '';
    };

    const handleLoadDemo = async () => {
        const ok = await confirm({
            title: 'Cargar datos de ejemplo',
            message: '¿Cargar datos de ejemplo? Esto reemplazará los datos actuales.',
            confirmText: 'Cargar ejemplo',
            danger: true,
        });
        if (!ok) return;
        router.post('/settings/demo', {}, { preserveScroll: true });
    };

    const handleClearAll = async () => {
        const ok = await confirm({
            title: 'Borrar todos los datos',
            message: '¿Seguro que deseas borrar TODOS tus amigos y calendario?',
            confirmText: 'Borrar todo',
            danger: true,
        });
        if (!ok) return;
        router.post('/settings/clear', {}, { preserveScroll: true });
    };

    return (
        <>
            <Head title="Ajustes" />

            <section id="view-settings" className="view active" aria-label="Ajustes y respaldo">
                <div className="section-top-bar">
                    <div>
                        <span className="eyebrow">Preferencias</span>
                        <h2>Ajustes</h2>
                        <p className="muted-text">Configuración del grupo y respaldo en base de datos SQLite.</p>
                    </div>
                </div>

                <form className="card settings-card" onSubmit={handleSaveSettings}>
                    <h3>Parámetros del grupo</h3>
                    <div className="form-grid-2">
                        <label className="field">
                            <span>Cuota x jugador (S/)</span>
                            <input
                                id="set-default-fee"
                                type="number"
                                min="0"
                                step="0.1"
                                inputMode="decimal"
                                value={form.defaultFee}
                                onChange={(e) => setForm((p) => ({ ...p, defaultFee: e.target.value }))}
                            />
                        </label>
                        <label className="field">
                            <span>Costo cancha (S/)</span>
                            <input
                                id="set-default-cost"
                                type="number"
                                min="0"
                                step="0.1"
                                inputMode="decimal"
                                value={form.defaultFieldCost}
                                onChange={(e) => setForm((p) => ({ ...p, defaultFieldCost: e.target.value }))}
                            />
                        </label>
                        <label className="field span-2">
                            <span>Meta de partidos para indicador</span>
                            <input
                                id="set-reward-goal"
                                type="number"
                                min="2"
                                max="20"
                                step="1"
                                inputMode="numeric"
                                value={form.rewardGoal}
                                onChange={(e) => setForm((p) => ({ ...p, rewardGoal: e.target.value }))}
                            />
                            <small className="field-hint">
                                Al llegar a {form.rewardGoal || 6} partidos jugados aparecerá el indicador informativo al lado del jugador.
                            </small>
                        </label>
                    </div>
                    <button id="btn-save-settings" className="btn btn-primary" type="submit">
                        Guardar ajustes
                    </button>
                </form>

                <div className="card settings-card">
                    <h3>Ciclo de conteo</h3>
                    <p className="muted-text">
                        Reinicia a 0/6 el contador del ciclo actual sin borrar el calendario de partidos.
                    </p>
                    <button
                        id="btn-reset-cycle"
                        className="btn btn-secondary"
                        type="button"
                        onClick={handleResetCycle}
                    >
                        Reiniciar conteo del ciclo actual (a 0/6)
                    </button>
                </div>

                <div className="card settings-card">
                    <h3>Copia de seguridad (SQLite)</h3>
                    <p className="muted-text">
                        Tus amigos, cobros y calendario se guardan automáticamente en la base de datos SQLite.
                    </p>
                    <div className="settings-btn-stack">
                        <a
                            id="btn-export-backup"
                            href="/settings/export"
                            className="btn btn-secondary"
                            style={{ textDecoration: 'none' }}
                        >
                            Descargar respaldo (.json)
                        </a>
                        <label className="btn btn-ghost file-btn">
                            Restaurar respaldo (.json)
                            <input
                                id="input-import-backup"
                                type="file"
                                accept=".json,application/json"
                                hidden
                                onChange={handleImport}
                            />
                        </label>
                    </div>
                </div>

                <div className="card settings-card danger-card">
                    <h3>Zona de limpieza</h3>
                    <div className="settings-btn-stack">
                        <button
                            id="btn-load-demo"
                            className="btn btn-ghost"
                            type="button"
                            onClick={handleLoadDemo}
                        >
                            Cargar datos de ejemplo
                        </button>
                        <button
                            id="btn-clear-all"
                            className="btn btn-danger"
                            type="button"
                            onClick={handleClearAll}
                        >
                            Borrar todos los datos
                        </button>
                    </div>
                </div>
            </section>
        </>
    );
}

export default function Index() {
    return (
        <AppLayout activeTab="settings">
            <SettingsView />
        </AppLayout>
    );
}
