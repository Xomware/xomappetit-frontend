import type { ReactNode } from 'react';

export function ErrorState({ title, error, onRetry }: { title: string; error: unknown; onRetry?: () => void }) {
  const message = error instanceof Error ? error.message : null;
  return (
    <div role="alert" className="border border-coral-500/30 bg-coral-500/5 rounded-xl px-4 py-5 text-center">
      <p className="font-semibold text-coral-200">{title}</p>
      {message && <p className="text-xs text-zinc-500 mt-1 break-words">{message}</p>}
      {onRetry && (
        <button
          type="button"
          onClick={onRetry}
          className="mt-3 min-h-11 bg-zinc-900 hover:bg-zinc-800 border border-zinc-800 hover:border-coral-500/50 text-zinc-100 text-sm font-bold uppercase tracking-wider px-4 rounded-lg transition focus:outline-none focus-visible:ring-2 focus-visible:ring-coral-400/50"
        >
          Try again
        </button>
      )}
    </div>
  );
}

export function EmptyState({ title, children }: { title: string; children?: ReactNode }) {
  return (
    <div className="text-center py-10 px-4 border border-dashed border-zinc-800 rounded-xl">
      <p className="font-display text-xl font-black uppercase tracking-wide text-zinc-200">{title}</p>
      {children && <div className="text-sm text-zinc-400 mt-2 max-w-sm mx-auto">{children}</div>}
    </div>
  );
}

export const primaryButton =
  'inline-flex items-center justify-center min-h-11 bg-gradient-to-r from-coral-500 to-coral-400 hover:from-coral-400 hover:to-coral-300 active:from-coral-600 active:to-coral-500 disabled:opacity-50 disabled:cursor-not-allowed text-white px-5 rounded-lg text-sm font-bold uppercase tracking-wide transition shadow-lg shadow-coral-500/20 focus:outline-none focus-visible:ring-2 focus-visible:ring-coral-400/60 focus-visible:ring-offset-2 focus-visible:ring-offset-zinc-950';

export const secondaryButton =
  'inline-flex items-center justify-center min-h-11 bg-zinc-900 hover:bg-zinc-800 active:bg-zinc-800/70 border border-zinc-800 hover:border-coral-500/50 disabled:opacity-50 text-zinc-100 px-4 rounded-lg text-sm font-bold uppercase tracking-wider transition focus:outline-none focus-visible:ring-2 focus-visible:ring-coral-400/50';
