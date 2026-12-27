'use client';
import { useEffect, useState } from 'react';
import Link from 'next/link';
import { useRequireAuth } from '@/lib/auth-context';
import { useMyPlaces, useNearby } from '@/lib/hooks';
import { Located, formatDate, useLocation } from '@/lib/geo';
import { RADII_MI, RadiusMi } from '@/lib/api';
import { PlaceRow, ScoreLabel } from '@/components/PlaceRow';
import { ScoreDisplay } from '@/components/Stars';
import { Segmented } from '@/components/Segmented';
import { EmptyState, ErrorState, secondaryButton } from '@/components/StateCards';
import Loader from '@/components/Loader';

type Tab = 'nearby' | 'mine';

export default function PlacesHome() {
  const { isAuthenticated, isLoading: authLoading } = useRequireAuth();
  const located = useLocation();
  const [tab, setTab] = useState<Tab>('nearby');

  if (authLoading || !isAuthenticated) return <Loader caption="heating up…" />;

  return (
    <main className="max-w-xl mx-auto px-4 py-6 space-y-5">
      <div>
        <h2 className="font-display text-2xl font-black uppercase tracking-wide">Places</h2>
        <p className="text-sm text-zinc-400 mt-1">Where you ate, what you ordered, how it went.</p>
      </div>

      <Segmented
        label="Places view"
        value={tab}
        onChange={setTab}
        options={[
          { value: 'nearby', label: 'Nearby' },
          { value: 'mine', label: 'My places' },
        ]}
      />

      {tab === 'nearby' ? <Nearby located={located} /> : <Mine />}
    </main>
  );
}

function Nearby({ located }: { located: Located }) {
  const [input, setInput] = useState('');
  const [q, setQ] = useState('');
  const [radiusMi, setRadiusMi] = useState<RadiusMi>(3);
  const point = located.status === 'locating' ? null : located.point;
  const { restaurants, center, searchedMi, isLoading, error, retry } = useNearby(point, q, radiusMi);
  const wider = RADII_MI.find((r) => r > radiusMi);
  const where = center ? center.label : located.status === 'device' ? 'you' : 'Charlotte';

  useEffect(() => {
    const t = setTimeout(() => setQ(input.trim()), 300);
    return () => clearTimeout(t);
  }, [input]);

  const addHref = q ? `/places/new?name=${encodeURIComponent(q)}` : '/places/new';

  return (
    <section className="space-y-4" aria-label="Nearby places">
      <div>
        <label htmlFor="place-search" className="block text-xs font-semibold uppercase tracking-wider text-zinc-400 mb-1.5">
          Search by name
        </label>
        <input
          id="place-search"
          type="search"
          value={input}
          onChange={(e) => setInput(e.target.value)}
          placeholder="Joe’s, or Joe’s Denver…"
          autoComplete="off"
          className="w-full bg-zinc-900 border border-zinc-800 focus:border-coral-500/60 rounded-lg px-3 h-11 text-sm text-zinc-100 placeholder:text-zinc-600 focus:outline-none focus:ring-2 focus:ring-coral-400/30"
        />
      </div>

      {located.status !== 'locating' && (
        <p className="text-xs text-zinc-500">
          Within {searchedMi} mi of {where}
        </p>
      )}

      {located.status === 'fallback' && (
        <p className="text-xs text-amber-200/80 bg-amber-500/10 border border-amber-500/20 rounded-lg px-3 py-2">
          {located.reason} Showing places near Charlotte.
        </p>
      )}

      <div aria-live="polite" aria-busy={isLoading}>
        {located.status === 'locating' ? (
          <Loader caption="finding you…" />
        ) : error ? (
          <ErrorState title="Couldn’t load nearby places." error={error} onRetry={retry} />
        ) : isLoading && restaurants.length === 0 ? (
          <Loader caption="looking around…" />
        ) : restaurants.length === 0 ? (
          <EmptyState title={q ? 'No match nearby' : 'Nothing nearby yet'}>
            {q
              ? `Nothing called “${q}” within ${radiusMi} mi.`
              : `No restaurants on the books within ${radiusMi} mi.`}
          </EmptyState>
        ) : (
          <ul className="space-y-2">
            {restaurants.map((r) => (
              <li key={r.restaurantId}>
                <PlaceRow restaurant={r} distanceM={r.distanceM}>
                  {r.me?.mean != null && (
                    <ScoreLabel label="You">
                      <ScoreDisplay score={r.me} size="sm" />
                    </ScoreLabel>
                  )}
                  <ScoreLabel label="Everyone">
                    <ScoreDisplay score={r.everyone} size="sm" empty="No ratings yet" />
                  </ScoreLabel>
                </PlaceRow>
              </li>
            ))}
          </ul>
        )}
      </div>

      {wider && !center && located.status !== 'locating' && !error && (
        <button type="button" onClick={() => setRadiusMi(wider)} disabled={isLoading} className={`${secondaryButton} w-full`}>
          {isLoading ? 'Looking…' : `Expand to ${wider} mi`}
        </button>
      )}

      <div className="flex items-center justify-between gap-3 border-t border-zinc-800 pt-4">
        <p className="text-sm text-zinc-400">Missing a spot?</p>
        <Link href={addHref} className={secondaryButton}>
          Add a place
        </Link>
      </div>
    </section>
  );
}

function Mine() {
  const { places, isLoading, error, retry } = useMyPlaces();

  if (isLoading) return <Loader caption="pulling your list…" />;
  if (error) return <ErrorState title="Couldn’t load your places." error={error} onRetry={retry} />;
  if (places.length === 0) {
    return (
      <EmptyState title="No visits yet">
        Open a place from Nearby and tap Log visit. Everywhere you rate lands here, best first.
      </EmptyState>
    );
  }

  return (
    <ul className="space-y-2" aria-label="My places">
      {places.map((p) => (
        <li key={p.restaurant.restaurantId}>
          <PlaceRow restaurant={p.restaurant}>
            <ScoreLabel label="You">
              <ScoreDisplay score={p.me} size="sm" empty="Not rated" />
            </ScoreLabel>
            <span className="text-xs text-zinc-500">
              {p.visitCount} {p.visitCount === 1 ? 'visit' : 'visits'} · last {formatDate(p.lastAt)}
            </span>
          </PlaceRow>
        </li>
      ))}
    </ul>
  );
}
