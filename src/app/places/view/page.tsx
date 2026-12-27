'use client';
import { Suspense, useState } from 'react';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { useAuth, useRequireAuth } from '@/lib/auth-context';
import { findMenu, usePlace } from '@/lib/hooks';
import { useUsersById, userLabel } from '@/lib/use-users-by-id';
import { categoryLabel, formatDate } from '@/lib/geo';
import { AXES, AXIS_LABELS, AxisScores, MenuStatus, PlaceDetail, PlaceDish, Score, Visit } from '@/types';
import { ScoreDisplay } from '@/components/Stars';
import { PrivacyBadge } from '@/components/PrivacyBadge';
import { ErrorState, primaryButton, secondaryButton } from '@/components/StateCards';
import { MenuImportSheet } from '@/components/MenuImportSheet';
import Loader from '@/components/Loader';

export default function PlaceViewPage() {
  return (
    <Suspense fallback={<Loader caption="loading place…" />}>
      <PlaceView />
    </Suspense>
  );
}

function PlaceView() {
  const id = useSearchParams().get('id');
  const { isAuthenticated, isLoading: authLoading } = useRequireAuth();
  const { place, isLoading, error, retry } = usePlace(id);

  if (authLoading || !isAuthenticated) return <Loader caption="heating up…" />;
  if (!id) return <Shell><ErrorState title="No place picked." error={null} /></Shell>;
  if (isLoading) return <Loader caption="loading place…" />;
  if (error || !place) {
    return (
      <Shell>
        <ErrorState title="Couldn’t load this place." error={error} onRetry={retry} />
      </Shell>
    );
  }
  return <Place place={place} />;
}

function Shell({ children }: { children: React.ReactNode }) {
  return (
    <main className="max-w-xl mx-auto px-4 py-6 space-y-6">
      <BackLink />
      {children}
    </main>
  );
}

function BackLink() {
  return (
    <Link href="/" className="inline-flex items-center min-h-11 text-sm font-semibold text-coral-400 hover:text-coral-300 rounded focus:outline-none focus-visible:ring-2 focus-visible:ring-coral-400/50">
      &larr; Places
    </Link>
  );
}

function Place({ place }: { place: PlaceDetail }) {
  const { user } = useAuth();
  const { restaurant: r, scores, dishes, myVisits } = place;
  const friendVisits = place.visibleVisits.filter((v) => v.userId !== user?.sub);
  const meta = [categoryLabel(r.category), [r.address, r.city, r.region].filter(Boolean).join(', ')]
    .filter(Boolean)
    .join(' · ');
  const logHref = `/visits/new?restaurantId=${encodeURIComponent(r.restaurantId)}`;
  const [importing, setImporting] = useState(false);
  const [added, setAdded] = useState<number | null>(null);

  return (
    <>
      <main className="max-w-xl mx-auto px-4 pt-4 pb-32 space-y-6">
        <BackLink />
        <header>
          <h1 className="font-display text-3xl font-black uppercase tracking-wide leading-tight brand-bar">{r.name}</h1>
          {meta && <p className="text-sm text-zinc-400 mt-3">{meta}</p>}
          {(r.website || r.phone) && (
            <p className="flex flex-wrap gap-x-4 mt-1 text-sm">
              {r.website && (
                <a href={r.website} target="_blank" rel="noreferrer" className="text-coral-400 hover:text-coral-300 underline-offset-2 hover:underline">
                  Website
                </a>
              )}
              {r.phone && (
                <a href={`tel:${r.phone}`} className="text-coral-400 hover:text-coral-300 underline-offset-2 hover:underline">
                  {r.phone}
                </a>
              )}
            </p>
          )}
        </header>

        <Section title="Scores">
          <dl className="divide-y divide-zinc-800 bg-zinc-900/60 border border-zinc-800 rounded-xl">
            <ScoreRow label="You" score={scores.me} empty="You haven’t rated it yet" />
            <ScoreRow label="Friends" score={scores.friends} />
            <ScoreRow label="Everyone" score={scores.everyone} />
          </dl>
          <AxesTable me={scores.axes.me} everyone={scores.axes.everyone} />
        </Section>

        <Section title="Menu">
          <MenuState menu={r.menu} hasDishes={dishes.length > 0} />
          {r.menu?.status !== 'found' && r.menu?.status !== 'finding' && <FindMenuButton restaurantId={r.restaurantId} />}
          <p aria-live="polite" className="text-sm text-emerald-300 empty:hidden">
            {added != null ? `Added ${added} ${added === 1 ? 'dish' : 'dishes'} to the menu.` : ''}
          </p>
          {dishes.length > 0 && (
            <ul className="divide-y divide-zinc-800 bg-zinc-900/60 border border-zinc-800 rounded-xl">
              {sortDishes(dishes).map((d) => (
                <DishRow key={d.dishId} dish={d} />
              ))}
            </ul>
          )}
          <button
            type="button"
            onClick={() => {
              setAdded(null);
              setImporting(true);
            }}
            className={`${secondaryButton} w-full`}
          >
            {dishes.length ? 'Add dishes from a photo' : 'Add the menu from a photo'}
          </button>
        </Section>

        <Section title="Your visits">
          {myVisits.length === 0 ? (
            <p className="text-sm text-zinc-500">You haven’t logged a visit here.</p>
          ) : (
            <ul className="space-y-2">
              {myVisits.map((v) => (
                <VisitCard key={v.visitId} visit={v} mine />
              ))}
            </ul>
          )}
        </Section>

        <FriendVisits visits={friendVisits} />
      </main>

      {importing && (
        <MenuImportSheet
          restaurantId={r.restaurantId}
          onClose={() => setImporting(false)}
          onSaved={(count) => {
            setImporting(false);
            setAdded(count);
          }}
        />
      )}

      <div className="fixed inset-x-0 bottom-0 z-20 border-t border-zinc-800 bg-zinc-950/95 backdrop-blur px-4 pt-3 pb-[max(0.75rem,env(safe-area-inset-bottom))]">
        <div className="max-w-xl mx-auto">
          <Link href={logHref} className={`${primaryButton} w-full`}>
            Log visit
          </Link>
        </div>
      </div>
    </>
  );
}

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section className="space-y-3">
      <h2 className="text-xs font-semibold uppercase tracking-wider text-zinc-400">{title}</h2>
      {children}
    </section>
  );
}

function ScoreRow({ label, score, empty }: { label: string; score: Score | null; empty?: string }) {
  return (
    <div className="flex items-center justify-between gap-3 px-4 py-3">
      <dt className="text-sm font-semibold text-zinc-200">{label}</dt>
      <dd>
        <ScoreDisplay score={score} empty={empty} showRaters={label !== 'You'} />
      </dd>
    </div>
  );
}

function AxesTable({ me, everyone }: { me: AxisScores | null; everyone: AxisScores | null }) {
  return (
    <table className="w-full text-sm">
      <caption className="sr-only">Scores by category</caption>
      <thead>
        <tr className="text-[10px] font-bold uppercase tracking-wider text-zinc-500">
          <th scope="col" className="text-left font-bold py-1">Category</th>
          <th scope="col" className="text-right font-bold py-1">You</th>
          <th scope="col" className="text-right font-bold py-1">Everyone</th>
        </tr>
      </thead>
      <tbody className="divide-y divide-zinc-800/70">
        {AXES.map((a) => (
          <tr key={a}>
            <th scope="row" className="text-left font-medium text-zinc-300 py-2">{AXIS_LABELS[a]}</th>
            <td className="text-right py-2">
              <ScoreDisplay score={axisScore(me, a)} size="sm" empty="–" />
            </td>
            <td className="text-right py-2">
              <ScoreDisplay score={axisScore(everyone, a)} size="sm" empty="–" />
            </td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}

function axisScore(axes: AxisScores | null, a: (typeof AXES)[number]): Score {
  return { mean: axes?.[a] ?? null, raters: 0 };
}

function sortDishes(dishes: PlaceDish[]): PlaceDish[] {
  const desc = (a: number | null | undefined, b: number | null | undefined) => (b ?? -1) - (a ?? -1);
  return [...dishes].sort(
    (a, b) => desc(a.me?.mean, b.me?.mean) || desc(a.everyone.mean, b.everyone.mean) || a.name.localeCompare(b.name),
  );
}

function FindMenuButton({ restaurantId }: { restaurantId: string }) {
  const [starting, setStarting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const start = async () => {
    setError(null);
    setStarting(true);
    try {
      await findMenu(restaurantId);
    } catch (err) {
      setError(err instanceof Error ? `Couldn’t start the search: ${err.message}` : 'Couldn’t start the search.');
    }
    setStarting(false);
  };

  return (
    <>
      <button type="button" onClick={start} disabled={starting} className={`${secondaryButton} w-full`}>
        {starting ? 'Starting…' : 'Find the menu online'}
      </button>
      {error && (
        <p role="alert" className="text-sm text-coral-200 bg-coral-500/10 border border-coral-500/30 rounded-lg px-3 py-2">
          {error}
        </p>
      )}
    </>
  );
}

function MenuState({ menu, hasDishes }: { menu?: MenuStatus; hasDishes: boolean }) {
  if (menu?.status === 'finding') {
    return (
      <p role="status" className="flex items-center gap-3 text-sm text-zinc-300 bg-zinc-900/60 border border-zinc-800 rounded-xl px-4 py-3">
        <span className="h-2.5 w-2.5 shrink-0 rounded-full bg-coral-400 animate-pulse" aria-hidden="true" />
        Finding the menu online. This takes about 20 seconds.
      </p>
    );
  }
  if (menu?.status === 'found' && menu.sourceUrl) {
    return (
      <p className="text-xs text-zinc-500">
        Menu from{' '}
        <a href={menu.sourceUrl} target="_blank" rel="noreferrer" className="text-coral-400 hover:text-coral-300 underline-offset-2 hover:underline">
          {hostOf(menu.sourceUrl)}
        </a>
        . Prices may have changed.
      </p>
    );
  }
  if (hasDishes) return null;
  return (
    <p className="text-sm text-zinc-500">
      {menu?.status === 'none' || menu?.status === 'failed'
        ? 'Couldn’t find this menu online. Snap a photo of it, or add what you ordered when you log a visit.'
        : 'No dishes yet.'}
    </p>
  );
}

function hostOf(url: string): string {
  try {
    return new URL(url).hostname.replace(/^www\./, '');
  } catch {
    return url;
  }
}

const hasScore = (s: Score | null) => s?.mean != null;

function DishRow({ dish }: { dish: PlaceDish }) {
  const notes = dish.myNotes.filter((n) => n.notes);
  const rated = hasScore(dish.me) || hasScore(dish.friends) || hasScore(dish.everyone);
  return (
    <li className="px-4 py-3">
      <div className="flex items-baseline justify-between gap-3">
        <p className="font-semibold text-zinc-100 break-words">{dish.name}</p>
        {dish.price != null && <span className="text-sm tabular-nums text-zinc-400 shrink-0">${dish.price.toFixed(2)}</span>}
      </div>
      {dish.description && <p className="text-xs text-zinc-500 mt-0.5 break-words">{dish.description}</p>}
      {rated && (
        <div className="mt-1.5 grid grid-cols-[5.5rem_1fr] gap-y-1 items-center text-xs">
          <span className="font-bold uppercase tracking-wider text-zinc-500">You</span>
          <ScoreDisplay score={dish.me} size="sm" empty="Not rated" />
          <span className="font-bold uppercase tracking-wider text-zinc-500">Friends</span>
          <ScoreDisplay score={dish.friends} size="sm" />
          <span className="font-bold uppercase tracking-wider text-zinc-500">Everyone</span>
          <ScoreDisplay score={dish.everyone} size="sm" />
        </div>
      )}
      {notes.length > 0 && (
        <ul className="mt-2 space-y-1 border-l-2 border-coral-500/40 pl-3">
          {notes.map((n) => (
            <li key={n.visitId} className="text-sm text-zinc-300 break-words">
              {n.notes}
              <span className="block text-xs text-zinc-500">{formatDate(n.visitedAt)}</span>
            </li>
          ))}
        </ul>
      )}
    </li>
  );
}

function FriendVisits({ visits }: { visits: Visit[] }) {
  const { map: users } = useUsersById(visits.map((v) => v.userId));
  return (
    <Section title="Friends’ visits">
      {visits.length === 0 ? (
        <p className="text-sm text-zinc-500">No visits from friends you can see.</p>
      ) : (
        <ul className="space-y-2">
          {visits.map((v) => (
            <VisitCard key={v.visitId} visit={v} who={userLabel(users.get(v.userId))} />
          ))}
        </ul>
      )}
    </Section>
  );
}

interface VisitCardProps {
  visit: Visit;
  mine?: boolean;
  who?: string;
}

function VisitCard({ visit, mine, who }: VisitCardProps) {
  const rated = AXES.filter((a) => visit.ratings[a] != null);
  return (
    <li className="bg-zinc-900/60 border border-zinc-800 rounded-xl px-4 py-3 space-y-2">
      <div className="flex items-center justify-between gap-2">
        <p className="text-sm font-semibold text-zinc-100 truncate">
          {who ? `${who} · ` : ''}
          {formatDate(visit.visitedAt)}
        </p>
        {mine && <PrivacyBadge privacy={visit.privacy} />}
      </div>
      <ScoreDisplay score={{ mean: visit.overall, raters: 1 }} empty="No overall score" />
      {rated.length > 0 && (
        <p className="text-xs text-zinc-400">
          {rated.map((a) => `${AXIS_LABELS[a]} ${visit.ratings[a]}`).join(' · ')}
        </p>
      )}
      {visit.notes && <p className="text-sm text-zinc-300 whitespace-pre-wrap break-words">{visit.notes}</p>}
      {visit.dishRatings.length > 0 && (
        <ul className="space-y-1 pt-1">
          {visit.dishRatings.map((d) => (
            <li key={d.dishId} className="text-sm">
              <span className="flex items-center justify-between gap-2">
                <span className="text-zinc-200 truncate">{d.name}</span>
                <ScoreDisplay score={{ mean: d.score, raters: 1 }} size="sm" />
              </span>
              {d.notes && <span className="block text-xs text-zinc-400 break-words">{d.notes}</span>}
            </li>
          ))}
        </ul>
      )}
    </li>
  );
}
