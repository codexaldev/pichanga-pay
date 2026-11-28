export default function SixMatchBadge({ friend, goal = 6 }) {
    const safeGoal = Math.max(2, Number(goal) || 6);
    const count = Number(friend?.paidSinceReward) || 0;
    if (count < safeGoal) return null;

    return <span className="constant-tag">Completó {safeGoal} partidos ({count})</span>;
}
