'use client';
import Link from 'next/link';
import { useAuth } from '@/lib/auth-context';
import { formatDate } from '@/lib/geo';
import { useUsersById, userLabel } from '@/lib/use-users-by-id';
import type { Restaurant, Visit } from '@/types';
import { ScoreDisplay } from './Stars';

export function RecentVisits({ visits }: { visits: (Visit & { restaurant: Restaurant })[] }) {
  const { user } = useAuth();
  const { map: users } = useUsersById(visits.map((v) => v.userId));
  return (
    <section className="space-y-3" aria-labelledby="recent-visits">
      <h3 id="recent-visits" className="text-xs font-semibold uppercase tracking-wider text-zinc-400">
        Recent visits
      </h3>
      {visits.length === 0 ? (
        <p className="text-sm text-zinc-500">No visits you can see yet.</p>
      ) : (
        <ul className="space-y-2">
          {visits.map((v) => {
            const who = v.userId === user?.sub ? 'You' : userLabel(users.get(v.userId));
            return (
              <li key={v.visitId}>
                <Link
                  href={`/places/view?id=${encodeURIComponent(v.restaurantId)}`}
                  className="block bg-zinc-900/60 border border-zinc-800 hover:border-coral-500/40 hover:bg-zinc-900 active:bg-zinc-800/80 rounded-xl px-4 py-3 transition focus:outline-none focus-visible:ring-2 focus-visible:ring-coral-400/50"
                >
                  <p className="text-sm text-zinc-300">
                    <span className="font-semibold text-zinc-100">{who}</span> ate at{' '}
                    <span className="font-semibold text-zinc-100">{v.restaurant.name}</span>
                  </p>
                  <p className="text-xs text-zinc-500 mt-0.5">{formatDate(v.visitedAt)}</p>
                  <div className="mt-1.5">
                    <ScoreDisplay score={{ mean: v.overall, raters: 1 }} size="sm" empty="No overall score" />
                  </div>
                  {v.notes && <p className="text-sm text-zinc-300 mt-1.5 line-clamp-2 break-words">{v.notes}</p>}
                </Link>
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}
