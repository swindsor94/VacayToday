import { useEffect, useMemo, useState } from 'react';
import { PlaceCard, dollarSigns } from './PlaceCard.jsx';
import { SkeletonGrid } from './SkeletonCard.jsx';
import { searchDining } from '../lib/placesApi.js';
import { claude, safeCall } from '../lib/claudeApi.js';
import { SortButtons, EmptyHint, ErrorBox } from './HotelsTab.jsx';
import { MapEmbed } from './MapEmbed.jsx';

const CUISINES = ['All', 'Seafood', 'Mexican', 'American', 'Asian', 'Italian', 'Mediterranean'];
const SORTS = [
  { id: 'rating', label: 'Rating' },
  { id: 'reviews', label: 'Most Reviewed' },
];

export function DiningTab({ state, searchToken }) {
  const { trip, addSavedItem, removeSavedItem, updateSavedItem } = state;
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);
  const [cuisine, setCuisine] = useState('All');
  const [sort, setSort] = useState('rating');
  const [descs, setDescs] = useState({});

  useEffect(() => {
    if (!trip.destination || searchToken === 0) return;
    let cancelled = false;
    setLoading(true); setError(null);
    searchDining(trip.destination, cuisine)
      .then((r) => {
        if (cancelled) return;
        setItems(r);
        fillDescs(r, trip.destination, setDescs);
      })
      .catch((e) => !cancelled && setError(e.message))
      .finally(() => !cancelled && setLoading(false));
    return () => { cancelled = true; };
  }, [searchToken, trip.destination, cuisine]);

  const sorted = useMemo(() => {
    const arr = [...items];
    if (sort === 'rating') arr.sort((a, b) => b.rating - a.rating);
    if (sort === 'reviews') arr.sort((a, b) => b.reviews - a.reviews);
    return arr;
  }, [items, sort]);

  if (!trip.destination) return <EmptyHint text="Enter a destination first." />;

  return (
    <div>
      <MapEmbed query={`restaurants in ${trip.destination}`} />
      {searchToken === 0 ? (
        <EmptyHint text="Press Search to find restaurants." />
      ) : loading ? (
        <SkeletonGrid count={6} />
      ) : error ? (
        <ErrorBox msg={error} />
      ) : (
        <>
          <div className="tab-toolbar">
            <div className="filter-group">
              {CUISINES.map((c) => (
                <button
                  key={c}
                  className={`pill ${cuisine === c ? 'active' : ''}`}
                  onClick={() => setCuisine(c)}
                >{c}</button>
              ))}
            </div>
            <SortButtons sort={sort} setSort={setSort} sorts={SORTS} />
          </div>
          {!sorted.length ? <EmptyHint text="No restaurants match." /> : (
            <div className="card-grid">
              {sorted.map((d) => {
                const saved = trip.saved.dining.find((x) => x.id === d.id);
                return (
                  <PlaceCard
                    key={d.id}
                    place={d}
                    saved={!!saved}
                    onSave={() => {
                      if (saved) removeSavedItem('dining', d.id);
                      else addSavedItem('dining', {
                        id: d.id, name: d.name, cost: 60,
                        photoName: d.photoName,
                      });
                    }}
                  >
                    <div className="card-meta-row">
                      <span>{dollarSigns(d.priceLevel)}</span>
                      {d.openNow != null && (
                        <span className={d.openNow ? 'open' : 'closed'}>
                          {d.openNow ? 'Open now' : 'Closed'}
                        </span>
                      )}
                    </div>
                    {d.summary && <p className="card-summary">{d.summary}</p>}
                    {!d.summary && (
                      <p className="card-summary">
                        {descs[d.id] || <span className="muted">…</span>}
                      </p>
                    )}
                    {saved && (
                      <div className="cost-edit">
                        <span>Est meal $</span>
                        <input
                          type="number"
                          min="0"
                          value={saved.cost}
                          onChange={(e) => updateSavedItem('dining', d.id, { cost: Number(e.target.value) || 0 })}
                        />
                      </div>
                    )}
                  </PlaceCard>
                );
              })}
            </div>
          )}
          <div className="attribution">Map and listings powered by Google Maps</div>
        </>
      )}
    </div>
  );
}

async function fillDescs(items, destination, setDescs) {
  for (const d of items.slice(0, 8)) {
    if (d.summary) continue;
    safeCall(
      () => claude.placeDescription({
        name: d.name, type: 'restaurant', destination, rating: d.rating,
      }),
      { description: '' },
    ).then((r) => {
      if (r?.description) setDescs((s) => ({ ...s, [d.id]: r.description }));
    });
  }
}
