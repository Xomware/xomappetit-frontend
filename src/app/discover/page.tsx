'use client';
import { useState } from 'react';
import Link from 'next/link';
import { useAuth, useRequireAuth } from '@/lib/auth-context';
import { useDiscover } from '@/lib/hooks';
import { formatDate, useLocation } from '@/lib/geo';
import { useUsersById, userLabel } from '@/lib/use-users-by-id';
import type { DiscoverResult, DiscoverScope } from '@/types';
import { PlaceRow, ScoreLabel } from '@/components/PlaceRow';
import { ScoreDisplay } from '@/components/Stars';
import { Segmented } from '@/components/Segmented';
import { EmptyState, ErrorState } from '@/components/StateCards';
import Loader from '@/components/Loader';

export default function DiscoverPage() {
  const { isAuthenticated, isLoading: authLoading } = useRequireAuth();
  const located = useLocation();
  const [scope, setScope] = useState<DiscoverScope>('friends');
  const point = located.status === 'locating' ? null : located.point;
  const { restaurants, recentVisits, isLoading, error, retry } = useDiscover(point, scope);

  if (authLoading || !isAuthenticated) return <Loader caption="heating up…" />;

  return (
    <main className="max-w-xl mx-auto px-4 py-6 space-y-5">
      <div>
        <h2 className="font-display text-2xl font-black uppercase tracking-wide">Discover</h2>
        <p className="text-sm text-zinc-400 mt-1">The best-rated spots around you.</p>
      </div>

      <Segmented
        label="Whose ratings"
        value={scope}
        onChange={setScope}
        options={[
          { value: 'friends', label: 'Friends' },
          { value: 'everyone', label: 'Everyone' },
        ]}
      />

      {located.status === 'fallback' && (
        <p className="text-xs text-amber-200/80 bg-amber-500/10 border border-amber-500/20 rounded-lg px-3 py-2">
          {located.reason} Showing places near Charlotte.
        </p>
      )}

      <div aria-live="polite" aria-busy={isLoading} className="space-y-6">
        {!point || isLoading ? (
          <Loader caption={point ? 'ranking the neighborhood…' : 'finding you…'} />
        ) : error ? (
          <ErrorState title="Couldn’t load Discover." error={error} onRetry={retry} />
        ) : (
          <>
            <section className="space-y-3" aria-labelledby="top-rated">
              <h3 id="top-rated" className="text-xs font-semibold uppercase tracking-wider text-zinc-400">
                Top rated nearby
              </h3>
              {restaurants.length === 0 ? (
                <EmptyState title="Nothing ranked yet">
                  {scope === 'friends'
                    ? 'Your friends haven’t rated anywhere around here. Log a visit or add friends.'
                    : 'Places show up once 3 people have rated them.'}
                </EmptyState>
              ) : (
                <ol className="space-y-2">
                  {restaurants.map((r) => (
                    <li key={r.restaurant.restaurantId}>
                      <PlaceRow restaurant={r.restaurant} distanceM={r.distanceM}>
                        <ScoreLabel label={scope === 'friends' ? 'Friends' : 'Everyone'}>
                          <ScoreDisplay score={r.score} size="sm" showRaters />
                        </ScoreLabel>
                      </PlaceRow>
                    </li>
                  ))}
                </ol>
              )}
            </section>

            <RecentVisits visits={recentVisits} />
          </>
        )}
      </div>
    </main>
  );
}

function RecentVisits({ visits }: { visits: DiscoverResult['recentVisits'] }) {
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
