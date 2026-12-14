'use client';
import Link from 'next/link';
import { useAuth, useRequireAuth } from '@/lib/auth-context';
import { useGroups } from '@/lib/hooks';
import { EmptyState, ErrorState, primaryButton } from '@/components/StateCards';
import Loader from '@/components/Loader';

export default function GroupsPage() {
  const { isAuthenticated, isLoading: authLoading } = useRequireAuth();
  const { user } = useAuth();
  const { groups, isLoading, error, retry } = useGroups();

  if (authLoading || !isAuthenticated) return <Loader caption="heating up…" />;

  return (
    <main className="max-w-xl mx-auto px-4 py-6 space-y-5">
      <div className="flex items-end justify-between gap-3">
        <div>
          <h2 className="font-display text-2xl font-black uppercase tracking-wide">Groups</h2>
          <p className="text-sm text-zinc-400 mt-1">Shared leaderboards for the people you eat with.</p>
        </div>
        <Link href="/groups/new" className={`${primaryButton} shrink-0`}>
          New group
        </Link>
      </div>

      <div aria-live="polite" aria-busy={isLoading}>
        {isLoading ? (
          <Loader caption="loading groups…" />
        ) : error ? (
          <ErrorState title="Couldn’t load your groups." error={error} onRetry={retry} />
        ) : groups.length === 0 ? (
          <EmptyState title="No groups yet">
            Start one with the friends you eat out with, and see where the group rates highest.
          </EmptyState>
        ) : (
          <ul className="space-y-2">
            {groups.map((g) => (
              <li key={g.groupId}>
                <Link
                  href={`/groups/view?id=${encodeURIComponent(g.groupId)}`}
                  className="flex items-center justify-between gap-3 min-h-14 bg-zinc-900/60 border border-zinc-800 hover:border-coral-500/40 hover:bg-zinc-900 active:bg-zinc-800/80 rounded-xl px-4 py-3 transition focus:outline-none focus-visible:ring-2 focus-visible:ring-coral-400/50"
                >
                  <span className="min-w-0">
                    <span className="block font-semibold text-zinc-100 truncate">{g.name}</span>
                    <span className="block text-xs text-zinc-500 mt-0.5">
                      {g.memberCount} {g.memberCount === 1 ? 'member' : 'members'}
                      {g.ownerId === user?.sub ? ' · You run it' : ''}
                    </span>
                  </span>
                  <span className="text-zinc-500 shrink-0" aria-hidden="true">&rarr;</span>
                </Link>
              </li>
            ))}
          </ul>
        )}
      </div>
    </main>
  );
}
