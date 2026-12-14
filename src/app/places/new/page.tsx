'use client';
import { FormEvent, Suspense, useState } from 'react';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { useRequireAuth } from '@/lib/auth-context';
import { addRestaurant } from '@/lib/hooks';
import { useLocation } from '@/lib/geo';
import { primaryButton } from '@/components/StateCards';
import Loader from '@/components/Loader';

export default function AddPlacePage() {
  return (
    <Suspense fallback={<Loader caption="loading…" />}>
      <AddPlace />
    </Suspense>
  );
}

const fieldCls =
  'w-full h-11 bg-zinc-900 border border-zinc-800 focus:border-coral-500/60 rounded-lg px-3 text-sm text-zinc-100 placeholder:text-zinc-600 focus:outline-none focus:ring-2 focus:ring-coral-400/30';
const labelCls = 'block text-xs font-semibold uppercase tracking-wider text-zinc-400 mb-1.5';

function AddPlace() {
  const router = useRouter();
  const { isAuthenticated, isLoading: authLoading } = useRequireAuth();
  const located = useLocation();
  const [name, setName] = useState(useSearchParams().get('name') ?? '');
  const [address, setAddress] = useState('');
  const [category, setCategory] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  if (authLoading || !isAuthenticated) return <Loader caption="heating up…" />;

  // The pin goes where the phone is, so the Charlotte fallback would plant it in the wrong city.
  const point = located.status === 'device' ? located.point : null;

  const onSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!point) return;
    if (!name.trim()) return setFormError('Give the place a name.');
    setFormError(null);
    setSubmitting(true);
    try {
      const restaurant = await addRestaurant({
        name: name.trim(),
        lat: point.lat,
        lng: point.lng,
        address: address.trim() || undefined,
        category: category.trim() || undefined,
      });
      router.push(`/places/view?id=${encodeURIComponent(restaurant.restaurantId)}`);
    } catch (err) {
      setFormError(err instanceof Error ? `Couldn’t add it: ${err.message}` : 'Couldn’t add the place.');
      setSubmitting(false);
    }
  };

  return (
    <main className="max-w-xl mx-auto px-4 py-4 space-y-5">
      <Link href="/" className="inline-flex items-center min-h-11 text-sm font-semibold text-coral-400 hover:text-coral-300 rounded focus:outline-none focus-visible:ring-2 focus-visible:ring-coral-400/50">
        &larr; Places
      </Link>
      <div>
        <h1 className="font-display text-3xl font-black uppercase tracking-wide">Add a place</h1>
        <p className="text-sm text-zinc-400 mt-1">For spots we don’t have yet. It’s pinned where you’re standing.</p>
      </div>

      <form onSubmit={onSubmit} className="space-y-4" noValidate>
        <div>
          <label htmlFor="place-name" className={labelCls}>Name</label>
          <input id="place-name" value={name} onChange={(e) => setName(e.target.value)} required className={fieldCls} />
        </div>
        <div>
          <label htmlFor="place-address" className={labelCls}>Address (optional)</label>
          <input id="place-address" value={address} onChange={(e) => setAddress(e.target.value)} autoComplete="street-address" className={fieldCls} />
        </div>
        <div>
          <label htmlFor="place-category" className={labelCls}>Kind of place (optional)</label>
          <input id="place-category" value={category} onChange={(e) => setCategory(e.target.value)} placeholder="Pizza, food truck, bar…" className={fieldCls} />
        </div>

        <p aria-live="polite" className="text-xs text-zinc-400">
          {located.status === 'locating' && 'Finding your location…'}
          {located.status === 'device' && 'Using your current location for the pin.'}
          {located.status === 'fallback' && (
            <span className="text-amber-200/80">{located.reason} Turn on location to add a place where you are.</span>
          )}
        </p>

        {formError && (
          <p role="alert" className="text-sm text-coral-200 bg-coral-500/10 border border-coral-500/30 rounded-lg px-3 py-2">
            {formError}
          </p>
        )}

        <button type="submit" disabled={!point || submitting} className={`${primaryButton} w-full`}>
          {submitting ? 'Adding…' : 'Add place'}
        </button>
      </form>
    </main>
  );
}
