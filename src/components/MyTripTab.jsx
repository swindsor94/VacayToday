import { useEffect, useState } from 'react';
import { computeTotals, exportTripPdf } from '../lib/pdf.js';
import { claude, safeCall } from '../lib/claudeApi.js';
import { encodeShare } from '../lib/storage.js';
import { EmptyHint } from './HotelsTab.jsx';

export function MyTripTab({ state }) {
  const { trip, updateTrip, removeHotel, removeSavedItem, setFlightCost } = state;
  const totals = computeTotals(trip);
  const budget = Number(trip.totalBudget) || 0;
  const remaining = budget - totals.total;

  return (
    <div className="mytrip">
      <BudgetSummary trip={trip} totals={totals} remaining={remaining} />

      <Section title="Flights">
        {trip.saved.flightCost > 0 ? (
          <div className="saved-row">
            <div>
              <strong>{trip.departureAirport || '—'} → {trip.destination || '—'}</strong>
              <div className="muted">{trip.checkIn} → {trip.checkOut}</div>
            </div>
            <div className="saved-cost">${trip.saved.flightCost}</div>
            <button className="link" onClick={() => setFlightCost(0)}>Remove</button>
          </div>
        ) : <p className="muted">No flight cost entered yet.</p>}
      </Section>

      <Section title="Hotel">
        {trip.saved.hotel ? (
          <div className="saved-row">
            <div>
              <strong>{trip.saved.hotel.name}</strong>
              <div className="muted">${trip.saved.hotel.nightlyRate}/night × {trip.saved.hotel.nights}</div>
            </div>
            <div className="saved-cost">${trip.saved.hotel.totalCost}</div>
            <button className="link" onClick={removeHotel}>Remove</button>
          </div>
        ) : <p className="muted">No hotel saved.</p>}
      </Section>

      <SavedListSection
        title="Activities" kind="activities"
        items={trip.saved.activities}
        onRemove={(id) => removeSavedItem('activities', id)}
      />
      <SavedListSection
        title="Dining" kind="dining"
        items={trip.saved.dining}
        onRemove={(id) => removeSavedItem('dining', id)}
      />
      <SavedListSection
        title="Sights" kind="sights"
        items={trip.saved.sights}
        onRemove={(id) => removeSavedItem('sights', id)}
      />

      <BestTimeCard trip={trip} />
      <PackingList trip={trip} />
      <TripNotes trip={trip} updateTrip={updateTrip} />

      <ActionsBar trip={trip} />
    </div>
  );
}

function Section({ title, children }) {
  return (
    <section className="mt-section">
      <h2>{title}</h2>
      {children}
    </section>
  );
}

function SavedListSection({ title, items, onRemove }) {
  return (
    <Section title={title}>
      {!items.length ? <p className="muted">Nothing saved yet.</p> : (
        <div className="saved-list">
          {items.map((it) => (
            <div key={it.id} className="saved-row">
              <div><strong>{it.name}</strong></div>
              <div className="saved-cost">${it.cost || 0}</div>
              <button className="link" onClick={() => onRemove(it.id)}>Remove</button>
            </div>
          ))}
        </div>
      )}
    </Section>
  );
}

function BudgetSummary({ trip, totals, remaining }) {
  const budget = Number(trip.totalBudget) || 0;
  const pct = budget > 0 ? Math.min(100, (totals.total / budget) * 100) : 0;
  return (
    <section className="mt-budget">
      <div className="mt-budget-head">
        <div>
          <h2>Budget</h2>
          <div className="muted">Estimated total vs. trip budget</div>
        </div>
        <div className={`mt-remaining ${remaining < 0 ? 'over' : 'under'}`}>
          {remaining < 0 ? `$${-remaining} over` : `$${remaining} left`}
        </div>
      </div>
      <div className="mt-bar">
        <div className="mt-bar-fill" style={{ width: `${pct}%`, background: remaining < 0 ? 'var(--c-over)' : 'var(--c-teal)' }} />
      </div>
      <div className="mt-rows">
        <Row label="Hotel" v={totals.hotel} />
        <Row label="Flights" v={totals.flights} />
        <Row label="Activities" v={totals.activities} />
        <Row label="Dining" v={totals.dining} />
        <Row label="Sights" v={totals.sights} />
        <Row label="Total" v={totals.total} bold />
        <Row label="Budget" v={budget} bold />
      </div>
    </section>
  );
}

function Row({ label, v, bold }) {
  return (
    <div className={`mt-row ${bold ? 'bold' : ''}`}>
      <span>{label}</span><span>${v}</span>
    </div>
  );
}

function BestTimeCard({ trip }) {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (!trip.destination) return;
    setLoading(true); setData(null);
    safeCall(
      () => claude.bestTimeToVisit({
        destination: trip.destination, checkIn: trip.checkIn, checkOut: trip.checkOut,
      }),
      null,
    ).then((r) => { setData(r); setLoading(false); });
  }, [trip.destination, trip.checkIn, trip.checkOut]);

  if (!trip.destination) return null;

  return (
    <section className="mt-section best-time">
      <h2>Best time to visit</h2>
      {loading || !data ? (
        <div className="skeleton-line lg shimmer" style={{ height: 80 }} />
      ) : (
        <div className="best-time-grid">
          <Info icon="📅" label="Best months" value={data.bestMonths} />
          <Info icon="🌤" label="Your dates" value={data.selectedMonthSummary} />
          <Info icon="📊" label="Season" value={data.season} />
          <Info icon="🎉" label="Festivals" value={data.festivals} />
          <Info icon="💡" label="Recommendation" value={data.recommendation} full />
        </div>
      )}
    </section>
  );
}

function Info({ icon, label, value, full }) {
  return (
    <div className={`info-card ${full ? 'full' : ''}`}>
      <div className="info-icon">{icon}</div>
      <div>
        <div className="info-label">{label}</div>
        <div className="info-value">{value || '—'}</div>
      </div>
    </div>
  );
}

function PackingList({ trip }) {
  const [list, setList] = useState(null);
  const [loading, setLoading] = useState(false);
  const [checked, setChecked] = useState({});

  const generate = async () => {
    setLoading(true);
    const r = await safeCall(
      () => claude.packingList({
        destination: trip.destination,
        checkIn: trip.checkIn,
        checkOut: trip.checkOut,
        activities: trip.saved.activities.map((a) => a.name),
        sights: trip.saved.sights.map((s) => s.name),
      }),
      null,
    );
    setList(r);
    setLoading(false);
  };

  useEffect(() => {
    if (trip.destination && !list) generate();
    // eslint-disable-next-line
  }, [trip.destination]);

  return (
    <section className="mt-section packing">
      <div className="section-head">
        <h2>Packing list</h2>
        <button className="link" onClick={generate} disabled={loading}>
          {loading ? 'Generating…' : '↻ Regenerate'}
        </button>
      </div>
      {!list ? (
        <p className="muted">No list yet.</p>
      ) : (
        <div className="packing-grid">
          {list.categories?.map((cat) => (
            <div key={cat.name} className="packing-cat">
              <h3>{cat.name}</h3>
              {cat.items.map((item) => {
                const key = `${cat.name}-${item}`;
                return (
                  <label key={key} className="packing-item">
                    <input
                      type="checkbox"
                      checked={!!checked[key]}
                      onChange={(e) => setChecked((c) => ({ ...c, [key]: e.target.checked }))}
                    />
                    <span className={checked[key] ? 'done' : ''}>{item}</span>
                  </label>
                );
              })}
            </div>
          ))}
        </div>
      )}
    </section>
  );
}

function TripNotes({ trip, updateTrip }) {
  return (
    <section className="mt-section">
      <h2>Trip notes</h2>
      <textarea
        className="notes"
        value={trip.notes}
        onChange={(e) => updateTrip({ notes: e.target.value })}
        placeholder="Confirmation numbers, addresses, reminders…"
        rows={6}
      />
    </section>
  );
}

function ActionsBar({ trip }) {
  const [copied, setCopied] = useState(false);
  const [packing, setPacking] = useState(null);

  const onExport = async () => {
    // Try to grab the latest packing list right before export
    const r = await safeCall(
      () => claude.packingList({
        destination: trip.destination,
        checkIn: trip.checkIn,
        checkOut: trip.checkOut,
        activities: trip.saved.activities.map((a) => a.name),
        sights: trip.saved.sights.map((s) => s.name),
      }),
      packing,
    );
    setPacking(r);
    exportTripPdf(trip, r);
  };

  const onShare = async () => {
    const url = `${window.location.origin}${window.location.pathname}#trip=${encodeShare(trip)}`;
    try {
      await navigator.clipboard.writeText(url);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      prompt('Copy this share link:', url);
    }
  };

  return (
    <div className="mt-actions">
      <button className="action-btn primary" onClick={onExport}>📄 Export to PDF</button>
      <button className="action-btn" onClick={onShare}>
        {copied ? '✓ Copied!' : '🔗 Copy share link'}
      </button>
    </div>
  );
}
