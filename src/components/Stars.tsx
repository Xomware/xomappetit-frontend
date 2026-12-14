import type { Score } from '@/types';

const STAR_PATH =
  'M12 2.5l2.94 5.96 6.56.95-4.75 4.63 1.12 6.54L12 17.5l-5.87 3.08 1.12-6.54L2.5 9.41l6.56-.95L12 2.5z';

const SIZES = { sm: 'h-3.5 w-3.5', md: 'h-5 w-5', lg: 'h-9 w-9' };

export type StarSize = keyof typeof SIZES;

interface StarProps {
  /** 0 empty, 1 half, 2 full. */
  fill: 0 | 1 | 2;
  size: StarSize;
}

export function Star({ fill, size }: StarProps) {
  return (
    <span className={`relative inline-block shrink-0 ${SIZES[size]}`} aria-hidden="true">
      <svg viewBox="0 0 24 24" className="absolute inset-0 h-full w-full text-zinc-700">
        <path d={STAR_PATH} fill="currentColor" />
      </svg>
      {fill > 0 && (
        <span className={`absolute inset-y-0 left-0 overflow-hidden ${fill === 2 ? 'w-full' : 'w-1/2'}`}>
          <svg viewBox="0 0 24 24" className={`h-full text-flame-400 ${SIZES[size]}`}>
            <path d={STAR_PATH} fill="currentColor" />
          </svg>
        </span>
      )}
    </span>
  );
}

/** 1-10 value as five half-stars. */
export function StarRow({ value, size = 'md' }: { value: number; size?: StarSize }) {
  const halves = Math.max(0, Math.min(10, Math.round(value)));
  return (
    <span className="inline-flex items-center gap-0.5" aria-hidden="true">
      {[1, 2, 3, 4, 5].map((n) => (
        <Star key={n} size={size} fill={halves >= n * 2 ? 2 : halves === n * 2 - 1 ? 1 : 0} />
      ))}
    </span>
  );
}

interface ScoreDisplayProps {
  score: Score | null | undefined;
  size?: StarSize;
  /** Text when there's no mean. */
  empty?: string;
  showRaters?: boolean;
}

export function ScoreDisplay({ score, size = 'md', empty = 'Not enough ratings yet', showRaters }: ScoreDisplayProps) {
  if (score?.mean == null) return <span className="text-xs text-zinc-500 italic">{empty}</span>;
  const label = `${score.mean.toFixed(1)} out of 10${showRaters ? `, ${score.raters} ${score.raters === 1 ? 'rater' : 'raters'}` : ''}`;
  return (
    <span role="img" className="inline-flex items-center gap-1.5" aria-label={label}>
      <StarRow value={score.mean} size={size} />
      <span className={`font-semibold tabular-nums text-zinc-100 ${size === 'sm' ? 'text-xs' : 'text-sm'}`} aria-hidden="true">
        {score.mean.toFixed(1)}
      </span>
      {showRaters && (
        <span className="text-xs text-zinc-500" aria-hidden="true">
          ({score.raters})
        </span>
      )}
    </span>
  );
}
