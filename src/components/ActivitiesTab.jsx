import { useEffect, useMemo, useState } from 'react';
import { PlaceCard } from './PlaceCard.jsx';
import { SkeletonGrid } from './SkeletonCard.jsx';
import { searchActivities } from '../lib/placesApi.js';
import { claude, safeCall } from '../lib/claudeApi.js';
import { SortButtons, EmptyHint, ErrorBox } from './HotelsTab.jsx';

const CATEGORIES = ['All', 'Water', 'Sightseeing', 'Adventure', 'Wildlife', 'Cultural'];
const SORTS = [
  { id: 'rating', label: 'Rating' },
  { id: 'reviews', label: 'Most Reviewed' },
];

export function ActivitiesTab({ state, searchToken }) {
  const { trip, addSavedItem, removeSavedItem, updateSavedItem } = state;
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);
  const [category, setCategory] = useState('All');
  const [sort, setSort] = useState('rating');
  const [descs, setDescs] = useState({});

  useEffect(() => {
    if (!trip.destination || searchToken === 0) return;
    let cancelled = false;
    setLoading(true); setError(null);
    searchActivities(trip.destination, category)
      .then((r) => {
        if (cancelled) return;
        setItems(r);
        fillDescriptions(r, trip.destination, setDescs);
      })
      .catch((e) => !cancelled && setError(e.message))
      .finally(() => !cancelled && setLoading(false));
    return () => { cancelled = true; };
  }, [searchToken, trip.destination, category]);

  const sorted = useMemo(() => {
    const arr = [...items];
    if (sort === 'rating') arr.sort((a, b) => b.rating - a.rating);
    if (sort === 'reviews') arr.sort((a, b) => b.reviews - a.reviews);
    return arr;
  }, [items, sort]);

  if (!trip.destination) return <EmptyHint text="Enter a destination first." />;
  if (loading) return <SkeletonGrid count={6} />;
  if (error) return <ErrorBox msg={error} />;
  if (searchToken === 0) return <EmptyHint text="Press Search to find activities." />;

  return (
    <div>
      <div className="tab-toolbar">
        <div className="filter-group">
          {CATEGORIES.map((c) => (
            <button
              key={c}
              className={`pill ${category === c ? 'active' : ''}`}
              onClick={() => setCategory(c)}
            >{c}</button>
          ))}
        </div>
        <SortButtons sort={sort} setSort={setSort} sorts={SORTS} />
      </div>
      {!sorted.length ? <EmptyHint text="No activities match." /> : (
        <div className="card-grid">
          {sorted.map((a) => {
            const saved = trip.saved.activities.find((x) => x.id === a.id);
            return (
              <PlaceCard
                key={a.id}
                place={a}
                saved={!!saved}
                onSave={() => {
                  if (saved) removeSavedItem('activities', a.id);
                  else addSavedItem('activities', {
                    id: a.id, name: a.name, cost: 50,
                    photoName: a.photoName,
                  });
                }}
              >
                {a.summary && <p className="card-summary">{a.summary}</p>}
                {!a.summary && (
                  <p className="card-summary">
                    {descs[a.id] || <span className="muted">…</span>}
                  </p>
                )}
                {saved && (
                  <div className="cost-edit">
                    <span>Est cost $</span>
                    <input
                      type="number"
                      min="0"
                      value={saved.cost}
                      onChange={(e) => updateSavedItem('activities', a.id, { cost: Number(e.target.value) || 0 })}
                    />
                  </div>
                )}
              </PlaceCard>
            );
          })}
        </div>
      )}
    </div>
  );
}

async function fillDescriptions(items, destination, setDescs) {
  for (const a of items.slice(0, 8)) {
    if (a.summary) continue;
    safeCall(
      () => claude.placeDescription({
        name: a.name, type: 'activity', destination, rating: a.rating,
      }),
      { description: '' },
    ).then((r) => {
      if (r?.description) setDescs((s) => ({ ...s, [a.id]: r.description }));
    });
  }
}
