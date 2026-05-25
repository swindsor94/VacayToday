import { useState } from 'react';
import { EmptyHint } from './HotelsTab.jsx';

const STOPS = [
  { id: 'any', label: 'All' },
  { id: 'nonstop', label: 'Non-stop' },
  { id: '1stop', label: '1 Stop' },
];

const SORTS = [
  { id: 'best', label: 'Best' },
  { id: 'cheapest', label: 'Cheapest' },
  { id: 'fastest', label: 'Fastest' },
];

export function FlightsTab({ state }) {
  const { trip, setFlightCost } = state;
  const [stops, setStops] = useState('any');
  const [sort, setSort] = useState('best');

  if (!trip.destination || !trip.departureAirport) {
    return <EmptyHint text="Enter both departure airport and destination to build a Google Flights search." />;
  }

  const url = buildGoogleFlightsUrl({
    from: trip.departureAirport,
    to: trip.destination,
    depart: trip.checkIn,
    ret: trip.checkOut,
    stops,
    sort,
  });

  return (
    <div>
      <div className="tab-toolbar">
        <div className="filter-group">
          {STOPS.map((s) => (
            <button
              key={s.id}
              className={`pill ${stops === s.id ? 'active' : ''}`}
              onClick={() => setStops(s.id)}
            >{s.label}</button>
          ))}
        </div>
        <div className="sort-buttons">
          {SORTS.map((s) => (
            <button
              key={s.id}
              className={`sort-btn ${sort === s.id ? 'active' : ''}`}
              onClick={() => setSort(s.id)}
            >{s.label}</button>
          ))}
        </div>
      </div>

      <a className="big-cta" href={url} target="_blank" rel="noreferrer">
        Search on Google Flights →
      </a>
      <div className="attribution">
        Powered by Google Flights
      </div>

      <div className="flight-skeletons">
        {[0, 1, 2, 3].map((i) => (
          <div className="flight-card" key={i}>
            <div className="flight-airline">
              <div className="skeleton-line sm shimmer" />
              <div className="skeleton-line xs shimmer" />
            </div>
            <div className="flight-times">
              <div><strong>—:—</strong><div className="muted">{trip.departureAirport}</div></div>
              <div className="flight-line">
                <div className="muted">— h — m</div>
                <div className="flight-dots">●━━━━●</div>
                <div className="muted">{stops === 'nonstop' ? 'Nonstop' : stops === '1stop' ? '1 stop' : '—'}</div>
              </div>
              <div><strong>—:—</strong><div className="muted">{trip.destination?.slice(0, 3).toUpperCase()}</div></div>
            </div>
            <div className="flight-price">
              <div className="muted">From</div>
              <div className="price-placeholder">$—</div>
            </div>
          </div>
        ))}
      </div>

      <div className="card flight-manual">
        <h3>Enter the flight cost you paid</h3>
        <p className="muted">Adds to your trip budget bar.</p>
        <div className="manual-input">
          <span>$</span>
          <input
            type="number"
            min="0"
            value={trip.saved.flightCost || ''}
            onChange={(e) => setFlightCost(e.target.value)}
            placeholder="0"
          />
          {trip.saved.flightCost > 0 && (
            <button className="link" onClick={() => setFlightCost(0)}>Clear</button>
          )}
        </div>
      </div>
    </div>
  );
}

function buildGoogleFlightsUrl({ from, to, depart, ret, stops, sort }) {
  // Google Flights doesn't have a fully stable query API, but #flt=FROM.TO.DATE works.
  // We construct a simple search URL that opens the standard flights UI.
  const base = 'https://www.google.com/travel/flights';
  const fromCode = from.trim().toUpperCase();
  const toQuery = encodeURIComponent(to);
  const params = new URLSearchParams();
  let q = `flights from ${fromCode} to ${to}`;
  if (depart) q += ` on ${depart}`;
  if (ret) q += ` returning ${ret}`;
  if (stops === 'nonstop') q += ' nonstop';
  if (stops === '1stop') q += ' 1 stop';
  if (sort === 'cheapest') q += ' cheapest';
  if (sort === 'fastest') q += ' fastest';
  params.set('q', q);
  return `${base}?${params.toString()}`;
}
