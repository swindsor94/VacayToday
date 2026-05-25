// Browser-side client that calls our /api/claude serverless proxy.
// The Anthropic API key never leaves the server.

async function call(task, input) {
  const r = await fetch('/api/claude', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ task, input }),
  });
  if (!r.ok) {
    const text = await r.text();
    throw new Error(`Claude proxy ${r.status}: ${text}`);
  }
  const json = await r.json();
  return json.data;
}

export const claude = {
  hotelSummary: (input) => call('hotel_summary', input),
  placeDescription: (input) => call('place_description', input),
  tripOverview: (input) => call('trip_overview', input),
  bestTimeToVisit: (input) => call('best_time_to_visit', input),
  packingList: (input) => call('packing_list', input),
};

// Best-effort: if Claude is down / not configured, fall back to a graceful default
// so the UI never breaks.
export async function safeCall(fn, fallback) {
  try {
    return await fn();
  } catch (e) {
    console.warn('Claude call failed, using fallback:', e.message);
    return fallback;
  }
}
