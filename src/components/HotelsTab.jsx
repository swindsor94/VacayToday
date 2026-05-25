import { useEffect, useMemo, useState } from 'react';
import { PlaceCard } from './PlaceCard.jsx';
import { SkeletonGrid } from './SkeletonCard.jsx';
import { searchHotels, estimateNightlyRate } from '../lib/placesApi.js';
import { claude, safeCall } from '../lib/claudeApi.js';
import { nightsBetween } from '../hooks/useTripState.js';

const SORTS = [
  { id: 'value', label: 'Value Score' },
  { id: 'rating', label: 'Rating' },
  { id: 'price', label: 'Price' },
];

export function HotelsTab({ state, searchToken }) {
  const { trip, saveHotel, removeHotel } = state;
  const [hotels, setHotels] = useState([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);
  const [sort, setSort] = useState('value');
  const [summaries, setSummaries] = useState({});

  const nights = nightsBetween(trip.checkIn, trip.checkOut) || 1;

  useEffect(() => {
    if (!trip.destination || searchToken === 0) return;
    let cancelled = false;
    setLoading(true); setError(null);
    searchHotels(trip.destination)
      .then((results) => {
        if (cancelled) return;
        const enriched = results.map((h) => {
          const nightlyRate = estimateNightlyRate(h);
          const totalCost = nightlyRate * nights;
          const valueScore = h.rating
            ? Math.round((h.rating / Math.max(1, nightlyRate)) * 2000)
            : 0;
          return { ...h, nightlyRate, totalCost, valueScore, nights };
        });
        const filtered = enriched.filter((h) => h.nightlyRate <= Number(trip.maxNightlyPrice));
        setHotels(filtered);
        fetchSummaries(filtered, trip.destination, setSummaries);
      })
      .catch((e) => !cancelled && setError(e.message))
      .finally(() => !cancelled && setLoading(false));
    return () => { cancelled = true; };
  }, [searchToken, trip.destination, trip.maxNightlyPrice, nights]);

  const sorted = useMemo(() => {
    const arr = [...hotels];
    if (sort === 'value') arr.sort((a, b) => b.valueScore - a.valueScore);
    if (sort === 'rating') arr.sort((a, b) => b.rating - a.rating);
    if (sort === 'price') arr.sort((a, b) => a.nightlyRate - b.nightlyRate);
    return arr;
  }, [hotels, sort]);

  const bestValueId = useMemo(() =>
    [...hotels].sort((a, b) => b.valueScore - a.valueScore)[0]?.id, [hotels]);
  const topRatedId = useMemo(() =>
    [...hotels].sort((a, b) => b.rating - a.rating)[0]?.id, [hotels]);

  if (!trip.destination) return <EmptyHint text="Enter a destination and hit Search." />;
  if (loading) return <SkeletonGrid count={6} />;
  if (error) return <ErrorBox msg={error} onRetry={() => state.updateTrip({})} />;
  if (!hotels.length && searchToken > 0) {
    return <EmptyHint text={`No hotels under $${trip.maxNightlyPrice}/night in ${trip.destination}. Try a higher max.`} />;
  }
  if (searchToken === 0) return <EmptyHint text="Press Search to find hotels." />;

  return (
    <div>
      <div className="tab-toolbar">
        <SortButtons sort={sort} setSort={setSort} sorts={SORTS} />
        <div className="result-count">{sorted.length} hotels</div>
      </div>
      <div className="card-grid">
        {sorted.map((h) => {
          const badges = [];
          if (h.id === bestValueId) badges.push({ label: 'Best Value', tone: 'value' });
          if (h.id === topRatedId) badges.push({ label: 'Top Rated', tone: 'rated' });
          const saved = trip.saved.hotel?.id === h.id;
          return (
            <PlaceCard
              key={h.id}
              place={h}
              badges={badges}
              saved={saved}
              onSave={() => {
                if (saved) removeHotel();
                else saveHotel({
                  id: h.id, name: h.name, address: h.address,
                  rating: h.rating, reviews: h.reviews,
                  nightlyRate: h.nightlyRate, nights: h.nights, totalCost: h.totalCost,
                  photoName: h.photoName,
                });
              }}
            >
              <div className="hotel-pricing">
                <div><strong>${h.nightlyRate}</strong>/night</div>
                <div className="muted">${h.totalCost} total ({nights} nights)</div>
              </div>
              <div className="value-row">
                <span className="value-score">Value {h.valueScore}/100</span>
              </div>
              <p className="card-summary">
                {summaries[h.id] || <span className="muted">Generating insight…</span>}
              </p>
            </PlaceCard>
          );
        })}
      </div>
    </div>
  );
}

async function fetchSummaries(hotels, destination, setSummaries) {
  // Limit Claude calls to top 8 — keeps cost trivial.
  const top = hotels.slice(0, 8);
  for (const h of top) {
    safeCall(
      () => claude.hotelSummary({
        name: h.name, rating: h.rating, reviews: h.reviews,
        priceUSD: h.nightlyRate, destination,
      }),
      { summary: '' },
    ).then((r) => {
      if (r?.summary) setSummaries((s) => ({ ...s, [h.id]: r.summary }));
    });
  }
}

export function SortButtons({ sort, setSort, sorts }) {
  return (
    <div className="sort-buttons">
      {sorts.map((s) => (
        <button
          key={s.id}
          className={`sort-btn ${sort === s.id ? 'active' : ''}`}
          onClick={() => setSort(s.id)}
        >
          {s.label}
        </button>
      ))}
    </div>
  );
}

export function EmptyHint({ text }) {
  return <div className="empty-hint">{text}</div>;
}

export function ErrorBox({ msg, onRetry }) {
  return (
    <div className="error-box">
      <p>Couldn't load — {msg}</p>
      {onRetry && <button onClick={onRetry}>Retry</button>}
    </div>
  );
}
