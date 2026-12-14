'use client';
import { FormEvent, useState } from 'react';
import Link from 'next/link';
import { useAuth } from '@/lib/auth-context';
import { useFriends } from '@/lib/hooks';
import { useUsersById, userLabel } from '@/lib/use-users-by-id';
import { ErrorState, primaryButton, secondaryButton } from './StateCards';
import { UserAvatar } from './UserAvatar';
import Loader from './Loader';

const NAME_MAX = 60;
/** Backend caps a group at 50 members, owner included. */
const PICK_MAX = 49;

export interface GroupFormValues {
  name: string;
  memberIds: string[];
}

interface Props {
  title: string;
  submitLabel: string;
  cancelHref: string;
  initial?: GroupFormValues;
  onSubmit: (values: GroupFormValues) => Promise<void>;
}

const fieldCls =
  'w-full h-11 bg-zinc-900 border border-zinc-800 focus:border-coral-500/60 rounded-lg px-3 text-sm text-zinc-100 placeholder:text-zinc-600 focus:outline-none focus:ring-2 focus:ring-coral-400/30';
const labelCls = 'block text-xs font-semibold uppercase tracking-wider text-zinc-400 mb-1.5';

export function GroupForm({ title, submitLabel, cancelHref, initial, onSubmit }: Props) {
  const { user } = useAuth();
  const { friends, isLoading, error, refresh } = useFriends();
  const [name, setName] = useState(initial?.name ?? '');
  const [picked, setPicked] = useState<string[]>(initial?.memberIds ?? []);
  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  // Current members stay listed even if the friendship has since ended, so the owner can still remove them.
  const options = [...new Set([...(initial?.memberIds ?? []), ...friends.map((f) => f.userId)])].filter(
    (id) => id !== user?.sub,
  );
  const { map: users } = useUsersById(options);
  const sorted = [...options].sort((a, b) => userLabel(users.get(a)).localeCompare(userLabel(users.get(b))));
  const full = picked.length >= PICK_MAX;

  const toggle = (id: string) =>
    setPicked((p) => (p.includes(id) ? p.filter((x) => x !== id) : [...p, id]));

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    const trimmed = name.trim();
    if (!trimmed) return setFormError('Give the group a name.');
    setFormError(null);
    setSubmitting(true);
    try {
      await onSubmit({ name: trimmed, memberIds: picked });
    } catch (err) {
      setFormError(err instanceof Error ? `Couldn’t save: ${err.message}` : 'Couldn’t save the group.');
      setSubmitting(false);
    }
  };

  return (
    <form onSubmit={submit} className="space-y-6" noValidate>
      <h1 className="font-display text-3xl font-black uppercase tracking-wide leading-tight">{title}</h1>

      <div>
        <label htmlFor="group-name" className={labelCls}>Name</label>
        <input
          id="group-name"
          value={name}
          maxLength={NAME_MAX}
          onChange={(e) => {
            setName(e.target.value);
            setFormError(null);
          }}
          placeholder="Sushi crew"
          autoComplete="off"
          className={fieldCls}
        />
      </div>

      <fieldset>
        <legend className={labelCls}>Members</legend>
        <p className="text-sm text-zinc-400 mb-3">
          Pick friends to add. Everyone in the group sees the group’s top places and dishes.
        </p>
        {isLoading ? (
          <Loader caption="loading friends…" />
        ) : error ? (
          <ErrorState title="Couldn’t load your friends." error={error} onRetry={refresh} />
        ) : sorted.length === 0 ? (
          <p className="text-sm text-zinc-500">
            No friends yet.{' '}
            <Link href="/friends" className="font-semibold text-coral-400 hover:text-coral-300 underline-offset-2 hover:underline">
              Add some
            </Link>{' '}
            first, or start the group on your own.
          </p>
        ) : (
          <ul className="space-y-1.5">
            {sorted.map((id) => {
              const on = picked.includes(id);
              const profile = users.get(id);
              return (
                <li key={id}>
                  <label
                    className={`flex items-center gap-3 min-h-14 rounded-lg border px-3 py-2 cursor-pointer transition has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-coral-400/50 has-[:disabled]:opacity-50 has-[:disabled]:cursor-not-allowed ${
                      on ? 'border-coral-500/50 bg-coral-500/10' : 'border-zinc-800 bg-zinc-900/60 hover:border-zinc-700'
                    }`}
                  >
                    <input
                      type="checkbox"
                      checked={on}
                      disabled={!on && full}
                      onChange={() => toggle(id)}
                      className="h-4 w-4 accent-coral-500"
                    />
                    <UserAvatar profile={profile} size="sm" />
                    <span className="min-w-0 flex-1">
                      <span className="block text-sm font-semibold text-zinc-100 truncate">{userLabel(profile)}</span>
                      {profile?.displayName?.trim() && profile.preferredUsername && (
                        <span className="block text-xs text-zinc-500 truncate">@{profile.preferredUsername}</span>
                      )}
                    </span>
                  </label>
                </li>
              );
            })}
          </ul>
        )}
        <p className="text-xs text-zinc-500 mt-2" aria-live="polite">
          {picked.length} picked{full ? ' · that’s the 50-person limit, you included' : ''}
        </p>
      </fieldset>

      {formError && (
        <p role="alert" className="text-sm text-coral-300">{formError}</p>
      )}

      <div className="flex gap-2">
        <Link href={cancelHref} className={secondaryButton}>Cancel</Link>
        <button type="submit" disabled={submitting} className={`${primaryButton} flex-1`}>
          {submitting ? 'Saving…' : submitLabel}
        </button>
      </div>
    </form>
  );
}
