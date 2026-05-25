import { useEffect, useMemo, useState } from 'react';
import { PlaceCard } from './PlaceCard.jsx';
import { SkeletonGrid } from './SkeletonCard.jsx';
import { searchSights } from '../lib/placesApi.js';
import { claude, safeCall } from '../lib/claudeApi.js';
import { SortButtons, EmptyHint, ErrorBox } from './HotelsTab.jsx';
import { MapEmbed } from './MapEmbed.jsx';

const TYPES = ['All', 'Natural Wonder', 'Beach', 'Landmark', 'Museum', 'Scenic'];
const SORTS = [
  { id: 'rating', label: 'Rating' },
  { id: 'reviews', label: 'Most Reviewed' },
];

export function SightsTab({ state, searchToken }) {
  const { trip, addSavedItem, removeSavedItem, updateSavedItem } = state;
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);
  const [type, setType] = useState('All');
  const [sort, setSort] = useState('rating');
  const [descs, setDescs] = useState({});

  useEffect(() => {
    if (!trip.destination || searchToken === 0) return;
    let cancelled = false;
    setLoading(true); setError(null);
    searchSights(trip.destination, type)
      .then((r) => {
        if (cancelled) return;
        setItems(r);
        fillDescs(r, trip.destination, setDescs);
      })
      .catch((e) => !cancelled && setError(e.message))
      .finally(() => !cancelled && setLoading(false));
    return () => { cancelled = true; };
  }, [searchToken, trip.destination, type]);

  const sorted = useMemo(() => {
    const arr = [...items];
    if (sort === 'rating') arr.sort((a, b) => b.rating - a.rating);
    if (sort === 'reviews') arr.sort((a, b) => b.reviews - a.reviews);
    return arr;
  }, [items, sort]);

  if (!trip.destination) return <EmptyHint text="Enter a destination first." />;

  return (
    <div>
      <MapEmbed query={`landmarks and sights in ${trip.destination}`} />
      {searchToken === 0 ? (
        <EmptyHint text="Press Search to find sights." />
      ) : loading ? (
        <SkeletonGrid count={6} />
      ) : error ? (
        <ErrorBox msg={error} />
      ) : (
        <>
          <div className="tab-toolbar">
            <div className="filter-group">
              {TYPES.map((t) => (
                <button
                  key={t}
                  className={`pill ${type === t ? 'active' : ''}`}
                  onClick={() => setType(t)}
                >{t}</button>
              ))}
            </div>
            <SortButtons sort={sort} setSort={setSort} sorts={SORTS} />
          </div>
          {!sorted.length ? <EmptyHint text="No sights match." /> : (
            <div className="card-grid">
              {sorted.map((s) => {
                const saved = trip.saved.sights.find((x) => x.id === s.id);
                return (
                  <PlaceCard
                    key={s.id}
                    place={s}
                    saved={!!saved}
                    onSave={() => {
                      if (saved) removeSavedItem('sights', s.id);
                      else addSavedItem('sights', {
                        id: s.id, name: s.name, cost: 0,
                        photoName: s.photoName,
                      });
                    }}
                  >
                    {s.summary && <p className="card-summary">{s.summary}</p>}
                    {!s.summary && (
                      <p className="card-summary">
                        {descs[s.id] || <span className="muted">…</span>}
                      </p>
                    )}
                    {saved && (
                      <div className="cost-edit">
                        <span>Entry $</span>
                        <input
                          type="number"
                          min="0"
                          value={saved.cost}
                          onChange={(e) => updateSavedItem('sights', s.id, { cost: Number(e.target.value) || 0 })}
                        />
                      </div>
                    )}
                  </PlaceCard>
                );
              })}
            </div>
          )}
        </>
      )}
    </div>
  );
}

async function fillDescs(items, destination, setDescs) {
  for (const s of items.slice(0, 8)) {
    if (s.summary) continue;
    safeCall(
      () => claude.placeDescription({
        name: s.name, type: 'sight', destination, rating: s.rating,
      }),
      { description: '' },
    ).then((r) => {
      if (r?.description) setDescs((s2) => ({ ...s2, [s.id]: r.description }));
    });
  }
}
