'use client';
import { FormEvent, Suspense, useId, useState } from 'react';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { useRequireAuth } from '@/lib/auth-context';
import { logVisit, usePlace } from '@/lib/hooks';
import type { LogDishRating } from '@/lib/api';
import { AXES, AXIS_LABELS, AxisScores, PlaceDish, Privacy } from '@/types';
import { StarInput } from '@/components/StarInput';
import { ErrorState, primaryButton, secondaryButton } from '@/components/StateCards';
import Loader from '@/components/Loader';

export default function LogVisitPage() {
  return (
    <Suspense fallback={<Loader caption="loading…" />}>
      <LogVisit />
    </Suspense>
  );
}

function LogVisit() {
  const restaurantId = useSearchParams().get('restaurantId');
  const { isAuthenticated, isLoading: authLoading } = useRequireAuth();
  const { place, isLoading, error, retry } = usePlace(restaurantId);

  if (authLoading || !isAuthenticated) return <Loader caption="heating up…" />;
  if (!restaurantId) {
    return (
      <Shell backHref="/">
        <ErrorState title="No place picked." error={null} />
      </Shell>
    );
  }
  const backHref = `/places/view?id=${encodeURIComponent(restaurantId)}`;
  if (isLoading) return <Loader caption="loading place…" />;
  if (error || !place) {
    return (
      <Shell backHref={backHref}>
        <ErrorState title="Couldn’t load this place." error={error} onRetry={retry} />
      </Shell>
    );
  }
  return (
    <Shell backHref={backHref}>
      <VisitForm restaurantId={restaurantId} name={place.restaurant.name} dishes={place.dishes} backHref={backHref} />
    </Shell>
  );
}

function Shell({ backHref, children }: { backHref: string; children: React.ReactNode }) {
  return (
    <main className="max-w-xl mx-auto px-4 py-4 space-y-5">
      <Link href={backHref} className="inline-flex items-center min-h-11 text-sm font-semibold text-coral-400 hover:text-coral-300 rounded focus:outline-none focus-visible:ring-2 focus-visible:ring-coral-400/50">
        &larr; Back
      </Link>
      {children}
    </main>
  );
}

interface DishDraft {
  key: number;
  name: string;
  score: number | null;
  notes: string;
}

const EMPTY_RATINGS: AxisScores = { food: null, service: null, speed: null, crowd: null, vibe: null, value: null };

const PRIVACY_OPTIONS: { value: Privacy; label: string; hint: string }[] = [
  { value: 'public', label: 'Public', hint: 'Anyone can see your name and notes.' },
  { value: 'friends', label: 'Friends', hint: 'Only friends see your name and notes.' },
  { value: 'private', label: 'Private', hint: 'Only you see this visit.' },
];

/** Mirrors the backend's nameKey so a typed name matches an existing dish. */
function nameKey(s: string): string {
  return s
    .normalize('NFKD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, ' ')
    .trim();
}

function localDate(d: Date): string {
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

const fieldCls =
  'w-full bg-zinc-900 border border-zinc-800 focus:border-coral-500/60 rounded-lg px-3 text-sm text-zinc-100 placeholder:text-zinc-600 focus:outline-none focus:ring-2 focus:ring-coral-400/30';
const labelCls = 'block text-xs font-semibold uppercase tracking-wider text-zinc-400 mb-1.5';

interface VisitFormProps {
  restaurantId: string;
  name: string;
  dishes: PlaceDish[];
  backHref: string;
}

function VisitForm({ restaurantId, name, dishes, backHref }: VisitFormProps) {
  const router = useRouter();
  const listId = useId();
  const today = localDate(new Date());
  const [date, setDate] = useState(today);
  const [ratings, setRatings] = useState<AxisScores>(EMPTY_RATINGS);
  const [rows, setRows] = useState<DishDraft[]>([]);
  const [nextKey, setNextKey] = useState(1);
  const [notes, setNotes] = useState('');
  const [privacy, setPrivacy] = useState<Privacy>('friends');
  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  const dishByKey = new Map(dishes.map((d) => [nameKey(d.name), d.dishId]));

  const addRow = () => {
    setRows((r) => [...r, { key: nextKey, name: '', score: null, notes: '' }]);
    setNextKey((k) => k + 1);
  };
  const updateRow = (key: number, patch: Partial<DishDraft>) =>
    setRows((r) => r.map((row) => (row.key === key ? { ...row, ...patch } : row)));
  const removeRow = (key: number) => setRows((r) => r.filter((row) => row.key !== key));

  const onSubmit = async (e: FormEvent) => {
    e.preventDefault();
    const filled = rows.filter((r) => r.name.trim() || r.score != null || r.notes.trim());
    if (filled.some((r) => !r.name.trim())) return setFormError('Every dish needs a name.');
    if (filled.some((r) => r.score == null)) return setFormError('Give every dish a star rating.');
    if (filled.length === 0 && AXES.every((a) => ratings[a] == null)) {
      return setFormError('Rate at least one thing about the visit or a dish.');
    }

    const dishRatings: LogDishRating[] = filled.map((r) => {
      const dishId = dishByKey.get(nameKey(r.name));
      const notesText = r.notes.trim() || undefined;
      return dishId
        ? { dishId, score: r.score!, notes: notesText }
        : { name: r.name.trim(), score: r.score!, notes: notesText };
    });
    // Today keeps the real time; a past date has no time, so pin it to local noon to stay on that day.
    const visitedAt = date === today ? new Date().toISOString() : new Date(`${date}T12:00:00`).toISOString();

    setFormError(null);
    setSubmitting(true);
    try {
      await logVisit({ restaurantId, visitedAt, ratings, notes: notes.trim() || undefined, privacy, dishRatings });
      router.push(backHref);
    } catch (err) {
      setFormError(err instanceof Error ? `Couldn’t save: ${err.message}` : 'Couldn’t save the visit.');
      setSubmitting(false);
    }
  };

  return (
    <form onSubmit={onSubmit} className="space-y-6" noValidate>
      <div>
        <p className="text-xs font-semibold uppercase tracking-wider text-coral-400">Log visit</p>
        <h1 className="font-display text-3xl font-black uppercase tracking-wide leading-tight">{name}</h1>
      </div>

      <div>
        <label htmlFor="visit-date" className={labelCls}>Date</label>
        <input
          id="visit-date"
          type="date"
          value={date}
          max={today}
          onChange={(e) => setDate(e.target.value || today)}
          className={`${fieldCls} h-11`}
        />
      </div>

      <fieldset className="space-y-3">
        <legend className={labelCls}>How was it?</legend>
        {AXES.map((a) => (
          <div key={a}>
            <p className="text-sm font-semibold text-zinc-200" aria-hidden="true">{AXIS_LABELS[a]}</p>
            <StarInput
              label={AXIS_LABELS[a]}
              value={ratings[a]}
              onChange={(v) => setRatings((r) => ({ ...r, [a]: v }))}
            />
          </div>
        ))}
      </fieldset>

      <fieldset className="space-y-3">
        <legend className={labelCls}>Dishes</legend>
        <datalist id={listId}>
          {dishes.map((d) => (
            <option key={d.dishId} value={d.name} />
          ))}
        </datalist>
        {rows.length === 0 && <p className="text-sm text-zinc-500">Add what you ordered to rate it on its own.</p>}
        {rows.map((row, i) => (
          <DishRowInput
            key={row.key}
            row={row}
            index={i}
            listId={listId}
            isExisting={dishByKey.has(nameKey(row.name))}
            onChange={(patch) => updateRow(row.key, patch)}
            onRemove={() => removeRow(row.key)}
          />
        ))}
        <button type="button" onClick={addRow} className={`${secondaryButton} w-full`}>
          + Add a dish
        </button>
      </fieldset>

      <div>
        <label htmlFor="visit-notes" className={labelCls}>Notes</label>
        <textarea
          id="visit-notes"
          rows={3}
          value={notes}
          onChange={(e) => setNotes(e.target.value)}
          placeholder="Who you went with, what to order next time…"
          className={`${fieldCls} py-2`}
        />
      </div>

      <fieldset>
        <legend className={labelCls}>Who sees this visit</legend>
        <p className="text-sm text-zinc-400 mb-3">
          Your scores always count toward friends and everyone averages, anonymously. This only controls who sees
          your name, notes and dish notes.
        </p>
        <div className="space-y-2">
          {PRIVACY_OPTIONS.map((o) => (
            <label
              key={o.value}
              className={`flex items-start gap-3 rounded-lg border px-3 py-3 cursor-pointer transition has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-coral-400/50 ${
                privacy === o.value ? 'border-coral-500/50 bg-coral-500/10' : 'border-zinc-800 bg-zinc-900/60 hover:border-zinc-700'
              }`}
            >
              <input
                type="radio"
                name="privacy"
                value={o.value}
                checked={privacy === o.value}
                onChange={() => setPrivacy(o.value)}
                className="mt-1 accent-coral-500"
              />
              <span>
                <span className="block text-sm font-semibold text-zinc-100">{o.label}</span>
                <span className="block text-xs text-zinc-400">{o.hint}</span>
              </span>
            </label>
          ))}
        </div>
      </fieldset>

      {formError && (
        <p role="alert" className="text-sm text-coral-200 bg-coral-500/10 border border-coral-500/30 rounded-lg px-3 py-2">
          {formError}
        </p>
      )}

      <button type="submit" disabled={submitting} className={`${primaryButton} w-full`}>
        {submitting ? 'Saving…' : 'Save visit'}
      </button>
    </form>
  );
}

interface DishRowInputProps {
  row: DishDraft;
  index: number;
  listId: string;
  isExisting: boolean;
  onChange: (patch: Partial<DishDraft>) => void;
  onRemove: () => void;
}

function DishRowInput({ row, index, listId, isExisting, onChange, onRemove }: DishRowInputProps) {
  const nameId = `dish-name-${row.key}`;
  const notesId = `dish-notes-${row.key}`;
  const label = row.name.trim() || `Dish ${index + 1}`;
  return (
    <div className="bg-zinc-900/60 border border-zinc-800 rounded-xl p-3 space-y-2">
      <div className="flex items-end gap-2">
        <div className="flex-1 min-w-0">
          <label htmlFor={nameId} className="block text-xs font-semibold text-zinc-400 mb-1">
            Dish {index + 1}
            {row.name.trim() && (
              <span className="ml-2 font-normal text-zinc-500">{isExisting ? 'on the menu' : 'new dish'}</span>
            )}
          </label>
          <input
            id={nameId}
            list={listId}
            value={row.name}
            onChange={(e) => onChange({ name: e.target.value })}
            placeholder="Pick or type a dish"
            autoComplete="off"
            className={`${fieldCls} h-11`}
          />
        </div>
        <button
          type="button"
          onClick={onRemove}
          aria-label={`Remove ${label}`}
          className="h-11 px-3 text-xs font-semibold uppercase tracking-wider text-zinc-500 hover:text-coral-300 rounded-md transition focus:outline-none focus-visible:ring-2 focus-visible:ring-coral-400/50"
        >
          Remove
        </button>
      </div>
      <StarInput label={`${label} rating`} value={row.score} onChange={(v) => onChange({ score: v })} />
      <div>
        <label htmlFor={notesId} className="block text-xs font-semibold text-zinc-400 mb-1">
          <span className="sr-only">{label} </span>Notes
        </label>
        <textarea
          id={notesId}
          rows={2}
          value={row.notes}
          onChange={(e) => onChange({ notes: e.target.value })}
          placeholder="Worth it? Too salty?"
          className={`${fieldCls} py-2`}
        />
      </div>
    </div>
  );
}
