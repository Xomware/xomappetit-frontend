'use client';
import { ChangeEvent, FormEvent, useEffect, useRef, useState } from 'react';
import { ApiError, MenuSource, dishesApi } from '@/lib/api';
import { addDishes } from '@/lib/hooks';
import { menuPhotoBase64 } from '@/lib/image';
import { Segmented } from './Segmented';
import { primaryButton, secondaryButton } from './StateCards';
import Loader from './Loader';

interface Props {
  restaurantId: string;
  onClose: () => void;
  onSaved: (count: number) => void;
}

interface Draft {
  key: number;
  name: string;
  description?: string;
  price?: number;
  exists: boolean;
  checked: boolean;
}

type Step = { kind: 'pick' } | { kind: 'reading' } | { kind: 'review'; drafts: Draft[] } | { kind: 'saving'; drafts: Draft[] };

const fieldCls =
  'w-full bg-zinc-900 border border-zinc-800 focus:border-coral-500/60 rounded-lg px-3 text-sm text-zinc-100 placeholder:text-zinc-600 focus:outline-none focus:ring-2 focus:ring-coral-400/30 disabled:opacity-50';

function importError(err: unknown): string {
  if (!(err instanceof ApiError)) return err instanceof Error ? err.message : 'Couldn’t read the menu.';
  if (err.status === 504) return 'That menu took too long to read. Try a photo of it instead.';
  if (err.status === 502) return 'Couldn’t make sense of that menu. Try again, or try a photo.';
  if (err.status === 404) return 'This place wasn’t found.';
  return err.detail || err.message;
}

export function MenuImportSheet({ restaurantId, onClose, onSaved }: Props) {
  const [mode, setMode] = useState<'photo' | 'url'>('photo');
  const [url, setUrl] = useState('');
  const [step, setStep] = useState<Step>({ kind: 'pick' });
  const [error, setError] = useState<string | null>(null);
  const busy = step.kind === 'reading' || step.kind === 'saving';
  const panel = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const opener = document.activeElement;
    panel.current?.focus();
    return () => {
      if (opener instanceof HTMLElement) opener.focus();
    };
  }, []);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !busy) onClose();
    };
    window.addEventListener('keydown', onKey);
    const prev = document.documentElement.style.overflow;
    document.documentElement.style.overflow = 'hidden';
    return () => {
      window.removeEventListener('keydown', onKey);
      document.documentElement.style.overflow = prev;
    };
  }, [busy, onClose]);

  const read = async (source: () => Promise<MenuSource>) => {
    setError(null);
    setStep({ kind: 'reading' });
    try {
      const { dishes } = await dishesApi.import(restaurantId, await source());
      if (dishes.length === 0) {
        setError('No menu found there. Try a clearer photo or a different link.');
        setStep({ kind: 'pick' });
        return;
      }
      setStep({
        kind: 'review',
        drafts: dishes.map((d, i) => ({ ...d, key: i, checked: !d.exists })),
      });
    } catch (err) {
      setError(importError(err));
      setStep({ kind: 'pick' });
    }
  };

  const onPhoto = (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    read(async () => {
      try {
        return { image: { mediaType: 'image/jpeg', data: await menuPhotoBase64(file) } };
      } catch {
        throw new Error('Couldn’t open that image. Try a JPEG or PNG.');
      }
    });
  };

  const onUrl = (e: FormEvent) => {
    e.preventDefault();
    const trimmed = url.trim();
    if (!/^https?:\/\/\S+\.\S+/i.test(trimmed)) return setError('Paste a full link, starting with https://');
    read(async () => ({ url: trimmed }));
  };

  const drafts = step.kind === 'review' || step.kind === 'saving' ? step.drafts : [];
  const update = (key: number, patch: Partial<Draft>) =>
    setStep((s) => (s.kind === 'review' ? { ...s, drafts: s.drafts.map((d) => (d.key === key ? { ...d, ...patch } : d)) } : s));
  const chosen = drafts.filter((d) => d.checked);
  const blank = chosen.some((d) => !d.name.trim());
  const newCount = drafts.filter((d) => !d.exists).length;

  const save = async () => {
    if (step.kind !== 'review') return;
    if (blank) return setError('Every checked dish needs a name.');
    const byLower = new Map(chosen.map((d) => [d.name.trim().toLowerCase(), d.name.trim()]));
    const names = [...byLower.values()];
    setError(null);
    setStep({ kind: 'saving', drafts: step.drafts });
    try {
      await addDishes(restaurantId, names);
      onSaved(names.length);
    } catch (err) {
      setError(err instanceof ApiError ? `Couldn’t save: ${err.detail}` : 'Couldn’t save the dishes.');
      setStep({ kind: 'review', drafts: step.drafts });
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/60 backdrop-blur-sm sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="menu-import-title"
    >
      <button type="button" aria-label="Close" onClick={onClose} disabled={busy} className="absolute inset-0 -z-10" />
      <div
        ref={panel}
        tabIndex={-1}
        className="bg-zinc-950 w-full sm:max-w-lg rounded-t-2xl focus:outline-none sm:rounded-2xl border border-zinc-800 shadow-2xl flex flex-col max-h-[90dvh] overflow-hidden"
      >
        <header className="flex items-center justify-between gap-3 p-4 border-b border-zinc-800">
          <div className="min-w-0">
            <h2 id="menu-import-title" className="font-display text-xl font-black uppercase tracking-wide">
              Import menu
            </h2>
            <p className="text-xs text-zinc-500 mt-0.5">
              {drafts.length > 0
                ? `${chosen.length} of ${drafts.length} checked · ${newCount} new`
                : 'A photo of the menu or a link to it.'}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            disabled={busy}
            aria-label="Close"
            className="h-11 w-11 grid place-items-center rounded-md text-zinc-400 hover:text-white hover:bg-zinc-800 transition disabled:opacity-40 focus:outline-none focus-visible:ring-2 focus-visible:ring-coral-400/50"
          >
            <svg viewBox="0 0 24 24" className="h-5 w-5" aria-hidden="true">
              <path
                fill="currentColor"
                d="M6.4 4.99 12 10.6l5.6-5.61 1.41 1.41L13.41 12l5.6 5.6-1.41 1.41L12 13.41l-5.6 5.6-1.41-1.41L10.59 12l-5.6-5.6L6.4 4.99z"
              />
            </svg>
          </button>
        </header>

        <div className="flex-1 overflow-y-auto p-4 space-y-4" aria-live="polite" aria-busy={busy}>
          {step.kind === 'reading' ? (
            <Loader caption="reading the menu… this can take up to 20 seconds" />
          ) : step.kind === 'pick' ? (
            <>
              <Segmented
                label="Import from"
                value={mode}
                onChange={(m) => {
                  setMode(m);
                  setError(null);
                }}
                options={[
                  { value: 'photo', label: 'Photo' },
                  { value: 'url', label: 'Link' },
                ]}
              />
              {mode === 'photo' ? (
                <div className="space-y-2">
                  <PhotoButton label="Take a photo" capture onChange={onPhoto} primary />
                  <PhotoButton label="Choose a photo" onChange={onPhoto} />
                  <p className="text-xs text-zinc-500">Get the whole page in frame, flat and well lit.</p>
                </div>
              ) : (
                <form onSubmit={onUrl} className="space-y-3" noValidate>
                  <div>
                    <label htmlFor="menu-url" className="block text-xs font-semibold uppercase tracking-wider text-zinc-400 mb-1.5">
                      Menu link
                    </label>
                    <input
                      id="menu-url"
                      type="url"
                      inputMode="url"
                      autoComplete="off"
                      value={url}
                      onChange={(e) => setUrl(e.target.value)}
                      placeholder="https://…/menu"
                      className={`${fieldCls} h-11`}
                    />
                    <p className="text-xs text-zinc-500 mt-1.5">A menu page, PDF or image.</p>
                  </div>
                  <button type="submit" disabled={!url.trim()} className={`${primaryButton} w-full`}>
                    Read menu
                  </button>
                </form>
              )}
            </>
          ) : (
            <ul className="space-y-2">
              {drafts.map((d, i) => (
                <DraftRow key={d.key} draft={d} index={i} disabled={busy} onChange={(patch) => update(d.key, patch)} />
              ))}
            </ul>
          )}

          {error && drafts.length === 0 && <ErrorNote>{error}</ErrorNote>}
        </div>

        {drafts.length > 0 && (
          <footer className="border-t border-zinc-800 p-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] space-y-2">
            {error && <ErrorNote>{error}</ErrorNote>}
            <div className="flex gap-2">
              <button
                type="button"
                disabled={busy}
                onClick={() => {
                  setError(null);
                  setStep({ kind: 'pick' });
                }}
                className={secondaryButton}
              >
                Start over
              </button>
              <button type="button" onClick={save} disabled={busy || chosen.length === 0} className={`${primaryButton} flex-1`}>
                {step.kind === 'saving'
                  ? 'Saving…'
                  : `Add ${chosen.length} ${chosen.length === 1 ? 'dish' : 'dishes'}`}
              </button>
            </div>
          </footer>
        )}
      </div>
    </div>
  );
}

function ErrorNote({ children }: { children: string }) {
  return (
    <p role="alert" className="text-sm text-coral-200 bg-coral-500/10 border border-coral-500/30 rounded-lg px-3 py-2">
      {children}
    </p>
  );
}

interface PhotoButtonProps {
  label: string;
  capture?: boolean;
  primary?: boolean;
  onChange: (e: ChangeEvent<HTMLInputElement>) => void;
}

function PhotoButton({ label, capture, primary, onChange }: PhotoButtonProps) {
  return (
    <label
      className={`${primary ? primaryButton : secondaryButton} w-full cursor-pointer has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-coral-400/60`}
    >
      {label}
      <input
        type="file"
        accept="image/*"
        capture={capture ? 'environment' : undefined}
        onChange={onChange}
        className="sr-only"
      />
    </label>
  );
}

interface DraftRowProps {
  draft: Draft;
  index: number;
  disabled: boolean;
  onChange: (patch: Partial<Draft>) => void;
}

function DraftRow({ draft, index, disabled, onChange }: DraftRowProps) {
  const checkId = `menu-dish-${index}`;
  const meta = [draft.description, draft.price != null ? `$${draft.price.toFixed(2)}` : null].filter(Boolean).join(' · ');
  return (
    <li
      className={`flex items-start gap-3 rounded-lg border px-3 py-2.5 transition ${
        draft.checked ? 'border-coral-500/40 bg-coral-500/5' : 'border-zinc-800 bg-zinc-900/60'
      }`}
    >
      <input
        id={checkId}
        type="checkbox"
        checked={draft.checked}
        disabled={disabled}
        onChange={(e) => onChange({ checked: e.target.checked })}
        aria-label={`Add ${draft.name || 'this dish'}`}
        className="mt-3.5 h-5 w-5 shrink-0 accent-coral-500"
      />
      <div className="min-w-0 flex-1">
        <label htmlFor={`${checkId}-name`} className="sr-only">
          Dish {index + 1} name
        </label>
        <input
          id={`${checkId}-name`}
          value={draft.name}
          disabled={disabled}
          maxLength={200}
          onChange={(e) => onChange({ name: e.target.value })}
          className={`${fieldCls} h-11 ${draft.checked && !draft.name.trim() ? 'border-coral-500/70' : ''}`}
        />
        {draft.exists && (
          <p className="text-[10px] font-bold uppercase tracking-wider text-zinc-500 mt-1.5">Already on the menu</p>
        )}
        {meta && <p className="text-xs text-zinc-500 mt-1 line-clamp-2 break-words">{meta}</p>}
      </div>
    </li>
  );
}
