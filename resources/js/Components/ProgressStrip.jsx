import { getCycleProgress } from '../utils/formatters';

export default function ProgressStrip({ totalPlayed = 0, goal = 6 }) {
    const { goal: safeGoal, progress, reached } = getCycleProgress(totalPlayed, goal);

    return (
        <div className="loyalty-row">
            <div className="loyalty-dots" aria-label={`${progress} de ${safeGoal} partidos`}>
                {Array.from({ length: safeGoal }).map((_, i) => (
                    <span
                        key={i}
                        className={`dot ${i < progress ? (reached ? 'ready' : 'filled') : ''}`}
                    />
                ))}
            </div>
            <span className={`loyalty-text ${reached ? 'gold' : ''}`}>
                {progress}/{safeGoal} partidos jugados
            </span>
        </div>
    );
}
