'use client';
import { Suspense, useState } from 'react';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { useAuth, useRequireAuth } from '@/lib/auth-context';
import { deleteGroup, leaveGroup, useGroup } from '@/lib/hooks';
import { ApiError } from '@/lib/api';
import { useLocation } from '@/lib/geo';
import { useUsersById, userLabel } from '@/lib/use-users-by-id';
import type { GroupBoard } from '@/types';
import { PlaceRow, ScoreLabel } from '@/components/PlaceRow';
import { RecentVisits } from '@/components/RecentVisits';
import { ScoreDisplay } from '@/components/Stars';
import { Segmented } from '@/components/Segmented';
import { EmptyState, ErrorState, secondaryButton } from '@/components/StateCards';
import { UserAvatar } from '@/components/UserAvatar';
import Loader from '@/components/Loader';

type Where = 'everywhere' | 'near';

export default function GroupViewPage() {
  return (
    <Suspense fallback={<Loader caption="loading group…" />}>
      <GroupView />
    </Suspense>
  );
}

function GroupView() {
  const id = useSearchParams().get('id');
  const { isAuthenticated, isLoading: authLoading } = useRequireAuth();
  const [where, setWhere] = useState<Where>('everywhere');
  const located = useLocation(where === 'near');
  const locating = where === 'near' && located.status === 'locating';
  const point = where === 'near' && located.status !== 'locating' ? located.point : null;
  const { board, isLoading, error, retry } = useGroup(locating ? null : id, point);

  if (authLoading || !isAuthenticated) return <Loader caption="heating up…" />;
  if (!id) return <Shell><ErrorState title="No group picked." error={null} /></Shell>;
  if (!board) {
    if (error) {
      return (
        <Shell>
          {error instanceof ApiError && error.status === 404 ? (
            <ErrorState title="This group doesn’t exist, or you’re not in it." error={null} />
          ) : (
            <ErrorState title="Couldn’t load this group." error={error} onRetry={retry} />
          )}
        </Shell>
      );
    }
    return <Loader caption="loading group…" />;
  }

  return (
    <Shell>
      <Header board={board} />

      <section className="space-y-3" aria-labelledby="top-places">
        <h2 id="top-places" className="text-xs font-semibold uppercase tracking-wider text-zinc-400">
          Top places
        </h2>
        <Segmented
          label="Which places"
          value={where}
          onChange={setWhere}
          options={[
            { value: 'everywhere', label: 'Everywhere' },
            { value: 'near', label: 'Near me' },
          ]}
        />
        {where === 'near' && located.status === 'fallback' && (
          <p className="text-xs text-amber-200/80 bg-amber-500/10 border border-amber-500/20 rounded-lg px-3 py-2">
            {located.reason} Showing places near Charlotte.
          </p>
        )}
        <div aria-live="polite" aria-busy={locating || isLoading}>
          {locating || isLoading ? (
            <Loader caption={locating ? 'finding you…' : 'ranking the group’s spots…'} />
          ) : error ? (
            <ErrorState title="Couldn’t load the group’s places." error={error} onRetry={retry} />
          ) : board.restaurants.length === 0 ? (
            <EmptyState title="Nothing ranked yet">
              {where === 'near'
                ? 'No group favorites around here yet.'
                : 'Places show up once 3 members have rated them.'}
            </EmptyState>
          ) : (
            <ol className="space-y-2">
              {board.restaurants.map((r) => (
                <li key={r.restaurant.restaurantId}>
                  <PlaceRow restaurant={r.restaurant} distanceM={r.distanceM}>
                    <ScoreLabel label="Group">
                      <ScoreDisplay score={r.score} size="sm" showRaters />
                    </ScoreLabel>
                  </PlaceRow>
                </li>
              ))}
            </ol>
          )}
        </div>
      </section>

      <TopDishes dishes={board.dishes} />
      <RecentVisits visits={board.recentVisits} />
      <Members board={board} />
      <MembershipActions board={board} />
    </Shell>
  );
}

function Shell({ children }: { children: React.ReactNode }) {
  return (
    <main className="max-w-xl mx-auto px-4 py-4 space-y-6">
      <Link href="/groups" className="inline-flex items-center min-h-11 text-sm font-semibold text-coral-400 hover:text-coral-300 rounded focus:outline-none focus-visible:ring-2 focus-visible:ring-coral-400/50">
        &larr; Groups
      </Link>
      {children}
    </main>
  );
}

function Header({ board }: { board: GroupBoard }) {
  const { user } = useAuth();
  const { group, members } = board;
  return (
    <header className="flex items-start justify-between gap-3">
      <div className="min-w-0">
        <h1 className="font-display text-3xl font-black uppercase tracking-wide leading-tight brand-bar break-words">
          {group.name}
        </h1>
        <p className="text-sm text-zinc-400 mt-3">
          {members.length} {members.length === 1 ? 'member' : 'members'}
        </p>
      </div>
      {group.ownerId === user?.sub && (
        <Link href={`/groups/edit?id=${encodeURIComponent(group.groupId)}`} className={`${secondaryButton} shrink-0`}>
          Edit
        </Link>
      )}
    </header>
  );
}

function TopDishes({ dishes }: { dishes: GroupBoard['dishes'] }) {
  return (
    <section className="space-y-3" aria-labelledby="top-dishes">
      <h2 id="top-dishes" className="text-xs font-semibold uppercase tracking-wider text-zinc-400">
        Top dishes
      </h2>
      {dishes.length === 0 ? (
        <p className="text-sm text-zinc-500">No dish has 3 ratings from the group yet.</p>
      ) : (
        <ol className="space-y-2">
          {dishes.map(({ dish, restaurant, score }) => (
            <li key={dish.dishId}>
              <Link
                href={`/places/view?id=${encodeURIComponent(restaurant.restaurantId)}`}
                className="block bg-zinc-900/60 border border-zinc-800 hover:border-coral-500/40 hover:bg-zinc-900 active:bg-zinc-800/80 rounded-xl px-4 py-3 transition focus:outline-none focus-visible:ring-2 focus-visible:ring-coral-400/50"
              >
                <p className="font-semibold text-zinc-100 truncate">{dish.name}</p>
                <p className="text-xs text-zinc-500 truncate mt-0.5">{restaurant.name}</p>
                <div className="mt-2">
                  <ScoreLabel label="Group">
                    <ScoreDisplay score={score} size="sm" showRaters />
                  </ScoreLabel>
                </div>
              </Link>
            </li>
          ))}
        </ol>
      )}
    </section>
  );
}

function Members({ board }: { board: GroupBoard }) {
  const { user } = useAuth();
  const { map: users } = useUsersById(board.members);
  const sorted = [...board.members].sort((a, b) =>
    a === board.group.ownerId ? -1 : b === board.group.ownerId ? 1 : userLabel(users.get(a)).localeCompare(userLabel(users.get(b))),
  );
  return (
    <section className="space-y-3" aria-labelledby="members">
      <h2 id="members" className="text-xs font-semibold uppercase tracking-wider text-zinc-400">
        Members
      </h2>
      <ul className="divide-y divide-zinc-800 bg-zinc-900/60 border border-zinc-800 rounded-xl">
        {sorted.map((id) => {
          const profile = users.get(id);
          const handle = profile?.preferredUsername;
          return (
            <li key={id} className="flex items-center gap-3 px-4 py-2.5">
              <UserAvatar profile={profile} size="sm" />
              <span className="min-w-0 flex-1 text-sm font-semibold text-zinc-100 truncate">
                {id === user?.sub ? 'You' : userLabel(profile)}
              </span>
              {id === board.group.ownerId && (
                <span className="text-[10px] font-bold uppercase tracking-wider text-coral-300 shrink-0">Owner</span>
              )}
              {handle && id !== user?.sub && (
                <Link
                  href={`/u/view?handle=${encodeURIComponent(handle)}`}
                  className="text-xs font-semibold text-coral-400 hover:text-coral-300 shrink-0 min-h-11 inline-flex items-center rounded focus:outline-none focus-visible:ring-2 focus-visible:ring-coral-400/50"
                >
                  Profile
                </Link>
              )}
            </li>
          );
        })}
      </ul>
    </section>
  );
}

function MembershipActions({ board }: { board: GroupBoard }) {
  const { user } = useAuth();
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [actionError, setActionError] = useState<string | null>(null);
  const { group } = board;
  const isOwner = group.ownerId === user?.sub;

  const run = async () => {
    const ok = window.confirm(
      isOwner
        ? `Delete “${group.name}”? Everyone loses the group’s leaderboard. This can’t be undone.`
        : `Leave “${group.name}”? You’ll need the owner to add you back.`,
    );
    if (!ok) return;
    setActionError(null);
    setBusy(true);
    try {
      if (isOwner) await deleteGroup(group.groupId);
      else await leaveGroup(group.groupId);
      router.replace('/groups');
    } catch (err) {
      setActionError(err instanceof Error ? err.message : 'Something went wrong.');
      setBusy(false);
    }
  };

  return (
    <div className="border-t border-zinc-800 pt-5 space-y-2">
      <button
        type="button"
        onClick={run}
        disabled={busy}
        className="inline-flex items-center justify-center min-h-11 w-full border border-coral-500/40 hover:border-coral-400 hover:bg-coral-500/10 active:bg-coral-500/20 disabled:opacity-50 disabled:cursor-not-allowed text-coral-300 px-4 rounded-lg text-sm font-bold uppercase tracking-wider transition focus:outline-none focus-visible:ring-2 focus-visible:ring-coral-400/50"
      >
        {busy ? 'Working…' : isOwner ? 'Delete group' : 'Leave group'}
      </button>
      {actionError && <p role="alert" className="text-sm text-coral-300">{actionError}</p>}
    </div>
  );
}
