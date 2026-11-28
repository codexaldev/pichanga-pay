export function todayISO() {
    const d = new Date();
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

export function formatDateDisplay(iso) {
    if (!iso || !iso.includes('-')) return iso || '';
    const [y, m, d] = iso.split('-');
    return `${d}/${m}/${y}`;
}

export function formatMoney(n) {
    return `S/ ${(Number(n) || 0).toFixed(2)}`;
}

export function getShiftInfo(startTime) {
    const hh = Number(String(startTime || '20:00').split(':')[0]);
    if (!Number.isNaN(hh) && hh >= 6 && hh < 18) {
        return { label: 'Día', cls: 'shift-day', icon: '☀️' };
    }
    return { label: 'Noche', cls: 'shift-night', icon: '🌙' };
}

export function addOneHour(hhmm) {
    const [hStr, mStr] = String(hhmm || '20:00').split(':');
    const h = ((Number(hStr) || 0) + 1) % 24;
    return `${String(h).padStart(2, '0')}:${mStr || '00'}`;
}

export function formatTimeRange(startTime, endTime) {
    const s = startTime || '20:00';
    const e = endTime || addOneHour(s);
    return `${s} – ${e}`;
}

export function hasCompletedSix(friend, goal = 6) {
    return Boolean(friend) && (Number(friend.paidSinceReward) || 0) >= Math.max(2, Number(goal) || 6);
}

export function getCycleProgress(totalPlayed, goal = 6) {
    const safeGoal = Math.max(2, Number(goal) || 6);
    const total = Math.max(0, Number(totalPlayed) || 0);
    const progress = total > 0 && total % safeGoal === 0 ? safeGoal : total % safeGoal;
    return {
        goal: safeGoal,
        progress,
        reached: progress === safeGoal,
    };
}

export const MONTH_NAMES = [
    'enero',
    'febrero',
    'marzo',
    'abril',
    'mayo',
    'junio',
    'julio',
    'agosto',
    'septiembre',
    'octubre',
    'noviembre',
    'diciembre',
];
