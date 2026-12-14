import Link from 'next/link';
import type { ReactNode } from 'react';
import type { Restaurant } from '@/types';
import { categoryLabel, formatDistance } from '@/lib/geo';

interface Props {
  restaurant: Restaurant;
  distanceM?: number;
  /** Score lines under the name. */
  children?: ReactNode;
}

export function PlaceRow({ restaurant, distanceM, children }: Props) {
  const meta = [categoryLabel(restaurant.category), restaurant.address].filter(Boolean).join(' · ');
  return (
    <Link
      href={`/places/view?id=${encodeURIComponent(restaurant.restaurantId)}`}
      className="block bg-zinc-900/60 border border-zinc-800 hover:border-coral-500/40 hover:bg-zinc-900 active:bg-zinc-800/80 rounded-xl px-4 py-3 transition focus:outline-none focus-visible:ring-2 focus-visible:ring-coral-400/50"
    >
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="font-semibold text-zinc-100 truncate">{restaurant.name}</p>
          {meta && <p className="text-xs text-zinc-500 truncate mt-0.5">{meta}</p>}
        </div>
        {distanceM != null && (
          <span className="shrink-0 text-xs font-semibold tabular-nums text-zinc-400">{formatDistance(distanceM)}</span>
        )}
      </div>
      {children && <div className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-1">{children}</div>}
    </Link>
  );
}

export function ScoreLabel({ label, children }: { label: string; children: ReactNode }) {
  return (
    <span className="inline-flex items-center gap-1.5">
      <span className="text-[10px] font-bold uppercase tracking-wider text-zinc-500">{label}</span>
      {children}
    </span>
  );
}
