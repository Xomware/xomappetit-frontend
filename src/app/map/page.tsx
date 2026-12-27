'use client';
import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import type { GeoJSONSource, Map as MapLibreMap } from 'maplibre-gl';
import 'maplibre-gl/dist/maplibre-gl.css';
import Link from 'next/link';
import { useRequireAuth } from '@/lib/auth-context';
import { useNearby } from '@/lib/hooks';
import { Point, useLocation } from '@/lib/geo';
import type { NearbyRestaurant } from '@/types';
import { PlaceRow, ScoreLabel } from '@/components/PlaceRow';
import { ScoreDisplay } from '@/components/Stars';
import Loader from '@/components/Loader';

const STYLE_URL = 'https://tiles.openfreemap.org/styles/liberty';
// The style's TileJSON already credits OpenFreeMap, OpenMapTiles and OpenStreetMap.
const OVERTURE_ATTRIBUTION = '<a href="https://overturemaps.org" target="_blank" rel="noreferrer">Overture Maps</a>';

// Map paint can't read CSS variables; these are --color-flame-400, --color-coral-500 and zinc-950.
const PIN_MINE = '#ffa94d';
const PIN_OTHER = '#f04444';
const PIN_STROKE = '#09090b';

export default function MapPage() {
  const { isAuthenticated, isLoading: authLoading } = useRequireAuth();
  const located = useLocation();
  const shellRef = useRef<HTMLElement>(null);
  const [top, setTop] = useState(0);

  // The beta banner's height varies, so size the map to whatever is left of the viewport.
  useLayoutEffect(() => {
    const measure = () => setTop(shellRef.current?.getBoundingClientRect().top ?? 0);
    measure();
    window.addEventListener('resize', measure);
    return () => window.removeEventListener('resize', measure);
  }, [authLoading, isAuthenticated]);

  if (authLoading || !isAuthenticated) return <Loader caption="heating up…" />;

  return (
    <main ref={shellRef} className="relative overflow-hidden" style={{ height: `calc(100dvh - ${top}px)` }}>
      <h2 className="sr-only">Map</h2>
      {located.status === 'locating' ? (
        <Loader caption="finding you…" />
      ) : (
        <PlacesMap start={located.point} notice={located.status === 'fallback' ? located.reason : null} />
      )}
    </main>
  );
}

function toGeoJSON(places: NearbyRestaurant[]): GeoJSON.FeatureCollection {
  return {
    type: 'FeatureCollection',
    features: places.map((p) => ({
      type: 'Feature',
      id: p.restaurantId,
      geometry: { type: 'Point', coordinates: [p.lng, p.lat] },
      properties: { id: p.restaurantId, mine: p.me != null },
    })),
  };
}

function PlacesMap({ start, notice }: { start: Point; notice: string | null }) {
  const containerRef = useRef<HTMLDivElement>(null);
  const mapRef = useRef<MapLibreMap | null>(null);
  const [ready, setReady] = useState(false);
  const [mapError, setMapError] = useState(false);
  const [center, setCenter] = useState<Point>(start);
  const [selected, setSelected] = useState<NearbyRestaurant | null>(null);
  const { restaurants, isLoading, error, retry } = useNearby(center, '', 3);

  useEffect(() => {
    let cancelled = false;
    let timer: ReturnType<typeof setTimeout>;

    import('maplibre-gl').then(({ default: maplibregl }) => {
      if (cancelled || !containerRef.current) return;
      const map = new maplibregl.Map({
        container: containerRef.current,
        style: STYLE_URL,
        center: [start.lng, start.lat],
        zoom: 14,
        attributionControl: { customAttribution: OVERTURE_ATTRIBUTION },
      });
      mapRef.current = map;
      map.addControl(new maplibregl.NavigationControl({ showCompass: false }), 'top-right');

      map.on('error', () => setMapError(true));
      map.on('load', () => {
        map.addSource('places', { type: 'geojson', data: toGeoJSON([]) });
        map.addLayer({
          id: 'places',
          type: 'circle',
          source: 'places',
          paint: {
            'circle-color': ['case', ['get', 'mine'], PIN_MINE, PIN_OTHER],
            'circle-radius': ['case', ['get', 'mine'], 10, 7],
            'circle-stroke-color': PIN_STROKE,
            'circle-stroke-width': 2,
          },
        });
        setMapError(false);
        setReady(true);
      });
      map.on('moveend', () => {
        clearTimeout(timer);
        timer = setTimeout(() => {
          const c = map.getCenter();
          setCenter({ lat: c.lat, lng: c.lng });
        }, 400);
      });
      map.on('click', (e) => {
        const hit = map.queryRenderedFeatures(e.point, { layers: ['places'] })[0];
        const id = hit?.properties?.id;
        setSelectedId(typeof id === 'string' ? id : null);
      });
      map.on('mouseenter', 'places', () => (map.getCanvas().style.cursor = 'pointer'));
      map.on('mouseleave', 'places', () => (map.getCanvas().style.cursor = ''));
    });

    return () => {
      cancelled = true;
      clearTimeout(timer);
      mapRef.current?.remove();
      mapRef.current = null;
    };
  }, [start]);

  // The click handler is registered once, so it reads the latest list through a ref.
  const placesRef = useRef(restaurants);
  placesRef.current = restaurants;
  const setSelectedId = (id: string | null) =>
    setSelected(id ? placesRef.current.find((p) => p.restaurantId === id) ?? null : null);

  useEffect(() => {
    if (!ready) return;
    mapRef.current?.getSource<GeoJSONSource>('places')?.setData(toGeoJSON(restaurants));
  }, [ready, restaurants]);

  const status = error
    ? null
    : isLoading
      ? 'Loading places…'
      : `${restaurants.length} ${restaurants.length === 1 ? 'place' : 'places'} here`;

  return (
    <>
      {/* maplibre's .maplibregl-map sets position: relative, so the map div can't be the absolute layer itself. */}
      <div className="absolute inset-0 bg-zinc-900">
        <div ref={containerRef} className="h-full w-full" aria-label="Map of nearby places" role="region" />
      </div>

      <div className="absolute top-3 left-3 right-16 flex flex-col items-start gap-2 pointer-events-none">
        {status && (
          <p aria-live="polite" className="pointer-events-auto bg-zinc-950/90 border border-zinc-800 rounded-lg px-3 py-1.5 text-xs font-semibold text-zinc-200">
            {status}
          </p>
        )}
        {notice && (
          <p className="pointer-events-auto bg-zinc-950/90 border border-amber-500/30 rounded-lg px-3 py-1.5 text-xs text-amber-200/90">
            {notice} Showing Charlotte.
          </p>
        )}
        {error && (
          <div role="alert" className="pointer-events-auto bg-zinc-950/95 border border-coral-500/40 rounded-lg px-3 py-2 text-xs text-coral-200 flex items-center gap-3">
            Couldn’t load places.
            <button type="button" onClick={retry} className="min-h-9 px-2 font-bold uppercase tracking-wider text-zinc-100 hover:text-coral-300 rounded focus:outline-none focus-visible:ring-2 focus-visible:ring-coral-400/50">
              Retry
            </button>
          </div>
        )}
        {mapError && !ready && (
          <p role="alert" className="pointer-events-auto bg-zinc-950/95 border border-coral-500/40 rounded-lg px-3 py-2 text-xs text-coral-200">
            The map didn’t load. Check your connection.
          </p>
        )}
      </div>

      {/* Pins live on a canvas, so keyboard and screen reader users get the same places as links. */}
      <ul className="sr-only" aria-label="Places on the map">
        {restaurants.map((r) => (
          <li key={r.restaurantId}>
            <Link href={`/places/view?id=${encodeURIComponent(r.restaurantId)}`}>{r.name}</Link>
          </li>
        ))}
      </ul>

      {selected && (
        <div className="absolute inset-x-3 bottom-[max(4.5rem,calc(env(safe-area-inset-bottom)+3.5rem))] z-10 flex items-start gap-2 bg-zinc-950 rounded-xl shadow-2xl shadow-black/60">
          <div className="flex-1 min-w-0">
            <PlaceRow restaurant={selected} distanceM={selected.distanceM}>
              {selected.me?.mean != null && (
                <ScoreLabel label="You">
                  <ScoreDisplay score={selected.me} size="sm" />
                </ScoreLabel>
              )}
              <ScoreLabel label="Everyone">
                <ScoreDisplay score={selected.everyone} size="sm" empty="No ratings yet" />
              </ScoreLabel>
            </PlaceRow>
          </div>
          <button
            type="button"
            onClick={() => setSelected(null)}
            aria-label="Close place card"
            className="h-11 w-11 shrink-0 grid place-items-center rounded-lg text-zinc-400 hover:text-white hover:bg-zinc-800 transition focus:outline-none focus-visible:ring-2 focus-visible:ring-coral-400/50"
          >
            <svg viewBox="0 0 24 24" className="h-5 w-5" aria-hidden="true">
              <path fill="currentColor" d="M6.4 4.99 12 10.6l5.6-5.61 1.41 1.41L13.41 12l5.6 5.6-1.41 1.41L12 13.41l-5.6 5.6-1.41-1.41L10.59 12l-5.6-5.6L6.4 4.99z" />
            </svg>
          </button>
        </div>
      )}
    </>
  );
}
