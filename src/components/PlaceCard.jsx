import { photoUrl } from '../lib/placesApi.js';

export function PlaceCard({
  place,
  badges = [],
  saved = false,
  onSave,
  children, // body extras (price, description, etc.)
  footer,
}) {
  const img = photoUrl(place.photoName, { maxWidth: 600 });
  return (
    <div className={`card ${saved ? 'card-saved' : ''}`}>
      <div className="card-photo">
        {img ? (
          <img src={img} alt={place.name} loading="lazy" />
        ) : (
          <div className="card-photo-fallback">📷</div>
        )}
        <button
          className={`heart ${saved ? 'on' : ''}`}
          onClick={onSave}
          title={saved ? 'Remove from trip' : 'Save to trip'}
        >
          {saved ? '♥' : '♡'}
        </button>
        <div className="card-badges">
          {badges.map((b) => (
            <span key={b.label} className={`badge badge-${b.tone || 'default'}`}>
              {b.label}
            </span>
          ))}
        </div>
      </div>
      <div className="card-body">
        <h3 className="card-name">{place.name}</h3>
        <div className="card-meta">
          <span className="stars">★ {place.rating?.toFixed?.(1) || '—'}</span>
          <span className="reviews">({place.reviews || 0})</span>
          {place.primaryType && (
            <span className="type-pill">{prettyType(place.primaryType)}</span>
          )}
        </div>
        {children}
      </div>
      {footer && <div className="card-footer">{footer}</div>}
    </div>
  );
}

function prettyType(t) {
  return t.replace(/_/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase());
}

export function dollarSigns(level) {
  if (level == null) return '';
  return '$'.repeat(Math.max(1, level));
}
