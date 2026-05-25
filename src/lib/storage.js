// Multi-trip localStorage layer.
//
// Schema:
//   vacaytoday.trips        -> { [tripId]: TripState }
//   vacaytoday.activeTripId -> string
//
// TripState fields:
//   id, name, destination, departureAirport, checkIn, checkOut,
//   maxNightlyPrice, totalBudget,
//   saved: { hotel: HotelItem|null, flightCost: number, activities: [Item], dining: [Item], sights: [Item] },
//   notes: string

const TRIPS_KEY = 'vacaytoday.trips';
const ACTIVE_KEY = 'vacaytoday.activeTripId';

export function blankTrip(name = 'New Trip') {
  return {
    id: cryptoId(),
    name,
    destination: '',
    departureAirport: '',
    checkIn: '',
    checkOut: '',
    maxNightlyPrice: 300,
    totalBudget: 3000,
    saved: {
      hotel: null,
      flightCost: 0,
      activities: [],
      dining: [],
      sights: [],
    },
    notes: '',
  };
}

export function loadAll() {
  try {
    const raw = localStorage.getItem(TRIPS_KEY);
    if (!raw) return {};
    return JSON.parse(raw);
  } catch {
    return {};
  }
}

export function saveAll(trips) {
  localStorage.setItem(TRIPS_KEY, JSON.stringify(trips));
}

export function getActiveId() {
  return localStorage.getItem(ACTIVE_KEY);
}

export function setActiveId(id) {
  localStorage.setItem(ACTIVE_KEY, id);
}

export function upsertTrip(trip) {
  const all = loadAll();
  all[trip.id] = trip;
  saveAll(all);
}

export function deleteTrip(id) {
  const all = loadAll();
  delete all[id];
  saveAll(all);
}

function cryptoId() {
  if (globalThis.crypto?.randomUUID) return crypto.randomUUID();
  return 'trip_' + Math.random().toString(36).slice(2, 10);
}

// ---- Share-link encode/decode ----
// Encodes minimal trip state into a URL hash so it survives static hosting.
const SHARE_FIELDS = [
  'name', 'destination', 'departureAirport', 'checkIn', 'checkOut',
  'maxNightlyPrice', 'totalBudget', 'saved', 'notes',
];

export function encodeShare(trip) {
  const slim = {};
  for (const f of SHARE_FIELDS) slim[f] = trip[f];
  const json = JSON.stringify(slim);
  return btoa(unescape(encodeURIComponent(json)));
}

export function decodeShare(encoded) {
  try {
    const json = decodeURIComponent(escape(atob(encoded)));
    return JSON.parse(json);
  } catch {
    return null;
  }
}

export function tripFromShare(encoded) {
  const slim = decodeShare(encoded);
  if (!slim) return null;
  return { ...blankTrip(slim.name || 'Shared Trip'), ...slim };
}
