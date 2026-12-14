'use client';
import { useState } from 'react';
import { useRequireAuth } from '@/lib/auth-context';
import { useDiscover } from '@/lib/hooks';
import { useLocation } from '@/lib/geo';
import type { DiscoverScope } from '@/types';
import { PlaceRow, ScoreLabel } from '@/components/PlaceRow';
import { ScoreDisplay } from '@/components/Stars';
import { RecentVisits } from '@/components/RecentVisits';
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
