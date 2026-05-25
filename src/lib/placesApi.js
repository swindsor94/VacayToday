// Google Places API (New) v1 — supports CORS for direct browser calls.
// Key is referrer-restricted in Google Cloud Console.

const KEY = import.meta.env.VITE_GOOGLE_PLACES_API_KEY;
const BASE = 'https://places.googleapis.com/v1';

const FIELDS = [
  'places.id',
  'places.displayName',
  'places.formattedAddress',
  'places.rating',
  'places.userRatingCount',
  'places.priceLevel',
  'places.types',
  'places.editorialSummary',
  'places.regularOpeningHours',
  'places.photos',
  'places.location',
  'places.websiteUri',
  'places.googleMapsUri',
  'places.primaryType',
].join(',');

async function searchText({ textQuery, includedType, maxResultCount = 20, locationBias }) {
  if (!KEY) throw new Error('VITE_GOOGLE_PLACES_API_KEY is not set');
  const body = { textQuery, maxResultCount };
  if (includedType) body.includedType = includedType;
  if (locationBias) body.locationBias = locationBias;

  const r = await fetch(`${BASE}/places:searchText`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'X-Goog-Api-Key': KEY,
      'X-Goog-FieldMask': FIELDS,
    },
    body: JSON.stringify(body),
  });
  if (!r.ok) {
    const text = await r.text();
    throw new Error(`Places API ${r.status}: ${text}`);
  }
  const json = await r.json();
  return (json.places || []).map(normalize);
}

function normalize(p) {
  const priceLevelMap = {
    PRICE_LEVEL_FREE: 0,
    PRICE_LEVEL_INEXPENSIVE: 1,
    PRICE_LEVEL_MODERATE: 2,
    PRICE_LEVEL_EXPENSIVE: 3,
    PRICE_LEVEL_VERY_EXPENSIVE: 4,
  };
  return {
    id: p.id,
    name: p.displayName?.text || 'Unnamed',
    address: p.formattedAddress || '',
    rating: p.rating || 0,
    reviews: p.userRatingCount || 0,
    priceLevel: priceLevelMap[p.priceLevel] ?? null,
    types: p.types || [],
    primaryType: p.primaryType || '',
    summary: p.editorialSummary?.text || '',
    hours: p.regularOpeningHours?.weekdayDescriptions || [],
    openNow: p.regularOpeningHours?.openNow,
    photoName: p.photos?.[0]?.name || null, // "places/XXX/photos/YYY"
    lat: p.location?.latitude,
    lng: p.location?.longitude,
    website: p.websiteUri,
    mapsUri: p.googleMapsUri,
  };
}

export function photoUrl(photoName, { maxWidth = 600 } = {}) {
  if (!photoName || !KEY) return null;
  return `${BASE}/${photoName}/media?maxWidthPx=${maxWidth}&key=${KEY}`;
}

export async function searchHotels(destination) {
  return searchText({
    textQuery: `hotels and resorts in ${destination}`,
    includedType: 'lodging',
    maxResultCount: 20,
  });
}

const ACTIVITY_QUERIES = {
  All: 'things to do',
  Water: 'water activities snorkeling kayaking',
  Sightseeing: 'sightseeing tours',
  Adventure: 'adventure activities hiking ziplining',
  Wildlife: 'wildlife tours animal experiences',
  Cultural: 'cultural experiences museums historical',
};

export async function searchActivities(destination, category = 'All') {
  const q = ACTIVITY_QUERIES[category] || ACTIVITY_QUERIES.All;
  return searchText({
    textQuery: `${q} in ${destination}`,
    includedType: 'tourist_attraction',
    maxResultCount: 20,
  });
}

const CUISINE_QUERIES = {
  All: 'restaurants',
  Seafood: 'seafood restaurants',
  Mexican: 'mexican restaurants',
  American: 'american restaurants',
  Asian: 'asian restaurants',
  Italian: 'italian restaurants',
  Mediterranean: 'mediterranean restaurants',
};

export async function searchDining(destination, cuisine = 'All') {
  const q = CUISINE_QUERIES[cuisine] || CUISINE_QUERIES.All;
  return searchText({
    textQuery: `${q} in ${destination}`,
    includedType: 'restaurant',
    maxResultCount: 20,
  });
}

const SIGHT_QUERIES = {
  All: 'famous sights and landmarks',
  'Natural Wonder': 'natural wonders waterfalls volcanoes',
  Beach: 'beaches',
  Landmark: 'landmarks monuments',
  Museum: 'museums',
  Scenic: 'scenic viewpoints lookouts',
};

export async function searchSights(destination, type = 'All') {
  const q = SIGHT_QUERIES[type] || SIGHT_QUERIES.All;
  return searchText({
    textQuery: `${q} in ${destination}`,
    includedType: 'tourist_attraction',
    maxResultCount: 20,
  });
}

// Autocomplete suggestions for the destination input.
// Returns [{ id, primary, secondary, full }] — short list of place predictions.
export async function autocompleteDestinations(input, { signal } = {}) {
  if (!KEY) throw new Error('VITE_GOOGLE_PLACES_API_KEY is not set');
  if (!input || input.trim().length < 2) return [];

  const r = await fetch(`${BASE}/places:autocomplete`, {
    method: 'POST',
    signal,
    headers: {
      'Content-Type': 'application/json',
      'X-Goog-Api-Key': KEY,
    },
    body: JSON.stringify({ input }),
  });
  if (!r.ok) {
    const text = await r.text();
    throw new Error(`Autocomplete ${r.status}: ${text}`);
  }
  const json = await r.json();
  return (json.suggestions || [])
    .filter((s) => s.placePrediction)
    .map((s) => {
      const p = s.placePrediction;
      return {
        id: p.placeId,
        primary: p.structuredFormat?.mainText?.text || p.text?.text || '',
        secondary: p.structuredFormat?.secondaryText?.text || '',
        full: p.text?.text || '',
        types: p.types || [],
      };
    });
}

// Heuristic: estimate a nightly rate from rating + priceLevel since Places API
// doesn't expose hotel pricing. Used only when no rate is available.
export function estimateNightlyRate(hotel) {
  const base = 80;
  const ratingBoost = (hotel.rating || 3) * 35;
  const priceLevelBoost = (hotel.priceLevel ?? 2) * 60;
  return Math.round(base + ratingBoost + priceLevelBoost);
}
