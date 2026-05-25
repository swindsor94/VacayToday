import { useState } from 'react';
import { DestinationInput } from './DestinationInput.jsx';

export function Header({ state, onSearch }) {
  const { trip, trips, createTrip, switchTrip, renameTrip, deleteTrip, updateTrip } = state;
  const [menuOpen, setMenuOpen] = useState(false);

  const onField = (field) => (e) => updateTrip({ [field]: e.target.value });

  return (
    <header className="header">
      <div className="header-top">
        <div className="brand">
          <span className="brand-mark">✈</span>
          <span className="brand-name">VacayToday</span>
        </div>

        <div className="trip-switcher">
          <button className="trip-name" onClick={() => setMenuOpen((o) => !o)}>
            {trip.name} <span className="chev">▾</span>
          </button>
          {menuOpen && (
            <div className="trip-menu" onMouseLeave={() => setMenuOpen(false)}>
              {Object.values(trips).map((t) => (
                <div
                  key={t.id}
                  className={`trip-menu-item ${t.id === trip.id ? 'active' : ''}`}
                  onClick={() => { switchTrip(t.id); setMenuOpen(false); }}
                >
                  <span>{t.name}</span>
                  {Object.keys(trips).length > 1 && (
                    <button
                      className="trip-del"
                      onClick={(e) => { e.stopPropagation(); deleteTrip(t.id); }}
                      title="Delete trip"
                    >×</button>
                  )}
                </div>
              ))}
              <div className="trip-menu-divider" />
              <button
                className="trip-menu-action"
                onClick={() => {
                  const name = prompt('Name this trip:', 'New Trip');
                  if (name) { createTrip(name); setMenuOpen(false); }
                }}
              >+ New trip</button>
              <button
                className="trip-menu-action"
                onClick={() => {
                  const name = prompt('Rename trip:', trip.name);
                  if (name) renameTrip(name);
                  setMenuOpen(false);
                }}
              >✎ Rename current</button>
            </div>
          )}
        </div>
      </div>

      <div className="header-grid">
        <Field label="Destination">
          <DestinationInput
            value={trip.destination}
            onChange={(v) => updateTrip({ destination: v })}
            placeholder="Maui, Hawaii"
          />
        </Field>
        <Field label="Departure airport">
          <input
            type="text"
            value={trip.departureAirport}
            onChange={onField('departureAirport')}
            placeholder="SFO"
          />
        </Field>
        <Field label="Check-in">
          <input type="date" value={trip.checkIn} onChange={onField('checkIn')} />
        </Field>
        <Field label="Check-out">
          <input type="date" value={trip.checkOut} onChange={onField('checkOut')} />
        </Field>
        <Field label="Max $/night">
          <input
            type="number"
            min="0"
            value={trip.maxNightlyPrice}
            onChange={onField('maxNightlyPrice')}
          />
        </Field>
        <Field label="Trip budget ($)">
          <input
            type="number"
            min="0"
            value={trip.totalBudget}
            onChange={onField('totalBudget')}
          />
        </Field>
        <button className="search-btn" onClick={onSearch} disabled={!trip.destination}>
          Search
        </button>
      </div>
    </header>
  );
}

function Field({ label, children }) {
  return (
    <label className="field">
      <span className="field-label">{label}</span>
      {children}
    </label>
  );
}
