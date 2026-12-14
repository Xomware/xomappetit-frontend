'use client';
import type { KeyboardEvent, MouseEvent } from 'react';
import { Star } from './Stars';

interface Props {
  /** 1-10, one point per half star; null = not rated. */
  value: number | null;
  onChange: (value: number | null) => void;
  label: string;
}

function valueText(v: number | null): string {
  if (v == null) return 'Not rated';
  return `${v / 2} of 5 stars`;
}

export function StarInput({ value, onChange, label }: Props) {
  const halves = value ?? 0;

  // Cells sit edge to edge, so the tap's x across the row maps straight to a half star.
  const onClick = (e: MouseEvent<HTMLDivElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const ratio = (e.clientX - rect.left) / rect.width;
    onChange(Math.min(10, Math.max(1, Math.ceil(ratio * 10))));
  };

  const onKeyDown = (e: KeyboardEvent<HTMLDivElement>) => {
    const step: Record<string, number | null> = {
      ArrowRight: Math.min(10, halves + 1),
      ArrowUp: Math.min(10, halves + 1),
      ArrowLeft: Math.max(1, halves - 1),
      ArrowDown: Math.max(1, halves - 1),
      Home: 1,
      End: 10,
      Delete: null,
      Backspace: null,
    };
    if (!(e.key in step)) return;
    e.preventDefault();
    onChange(step[e.key]);
  };

  return (
    <div className="flex items-center gap-2">
      <div
        role="slider"
        tabIndex={0}
        aria-label={label}
        aria-valuemin={1}
        aria-valuemax={10}
        aria-valuenow={value ?? undefined}
        aria-valuetext={valueText(value)}
        onClick={onClick}
        onKeyDown={onKeyDown}
        className="flex cursor-pointer touch-manipulation select-none rounded-lg focus:outline-none focus-visible:ring-2 focus-visible:ring-coral-400/60"
      >
        {[1, 2, 3, 4, 5].map((n) => (
          <span key={n} className="grid h-11 w-11 place-items-center">
            <Star size="lg" fill={halves >= n * 2 ? 2 : halves === n * 2 - 1 ? 1 : 0} />
          </span>
        ))}
      </div>
      <span className="w-8 text-sm font-semibold tabular-nums text-zinc-300" aria-hidden="true">
        {value == null ? '–' : value}
      </span>
      {value != null && (
        <button
          type="button"
          onClick={() => onChange(null)}
          aria-label={`Clear ${label}`}
          className="h-11 px-2 text-xs font-semibold uppercase tracking-wider text-zinc-500 hover:text-zinc-200 rounded-md transition focus:outline-none focus-visible:ring-2 focus-visible:ring-coral-400/50"
        >
          Clear
        </button>
      )}
    </div>
  );
}
