'use client';
import { useEffect, useState } from 'react';

export interface Point {
  lat: number;
  lng: number;
}

export const CHARLOTTE: Point = { lat: 35.2271, lng: -80.8431 };

export type Located =
  | { status: 'locating' }
  | { status: 'device'; point: Point }
  | { status: 'fallback'; point: Point; reason: string };

/**
 * Browser location once on mount, or once `enabled` turns true; Charlotte when it's denied, unsupported or slow.
 * Stays 'locating' while disabled, so the permission prompt only shows when the user asks for it.
 */
export function useLocation(enabled = true): Located {
  const [state, setState] = useState<Located>({ status: 'locating' });

  useEffect(() => {
    if (!enabled) return;
    if (!navigator.geolocation) {
      setState({ status: 'fallback', point: CHARLOTTE, reason: 'Location isn’t available in this browser.' });
      return;
    }
    navigator.geolocation.getCurrentPosition(
      (pos) => setState({ status: 'device', point: { lat: pos.coords.latitude, lng: pos.coords.longitude } }),
      (err) =>
        setState({
          status: 'fallback',
          point: CHARLOTTE,
          reason: err.code === err.PERMISSION_DENIED ? 'Location is turned off.' : 'Couldn’t find your location.',
        }),
      { enableHighAccuracy: false, timeout: 8000, maximumAge: 5 * 60_000 },
    );
  }, [enabled]);

  return state;
}

export function formatDistance(m: number): string {
  const miles = m / 1609.344;
  if (miles < 0.1) return `${Math.round(m * 3.28084)} ft`;
  return `${miles < 10 ? miles.toFixed(1) : Math.round(miles)} mi`;
}

export function categoryLabel(category: string | null): string | null {
  if (!category) return null;
  const s = category.replace(/_/g, ' ');
  return s.charAt(0).toUpperCase() + s.slice(1);
}

export function formatDate(iso: string): string {
  return new Date(iso).toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' });
}
