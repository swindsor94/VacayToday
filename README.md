# VacayToday

A personal vacation planning web app. Search hotels, activities, dining, and sights via Google Places, build a budget-tracked itinerary, get Claude-generated trip insights and packing lists, then export to PDF or share via link.

Built with React + Vite, deployed to Vercel, powered by Claude Opus 4.7.

---

## Quick start (local)

```bash
git clone <your-repo> vacaytoday
cd vacaytoday
npm install
cp .env.example .env
# fill in your three API keys in .env
npm run dev
```

Open http://localhost:5173. The Vite dev server proxies `/api/claude` to the serverless handler in `api/claude.js`, so Claude works locally without `vercel dev`.

---

## Getting the three API keys

### 1. Google Places API (New) — `VITE_GOOGLE_PLACES_API_KEY`

1. Go to https://console.cloud.google.com/ and create a new project (e.g. "vacaytoday").
2. In **APIs & Services → Library**, enable:
   - **Places API (New)**
   - **Maps Embed API**
3. In **APIs & Services → Credentials**, click **Create credentials → API key**.
4. Copy the key into `VITE_GOOGLE_PLACES_API_KEY`.
5. **Restrict it.** Click the key → Application restrictions → HTTP referrers → add:
   - `http://localhost:5173/*`
   - `https://your-app.vercel.app/*` (after deploying)
6. Under **API restrictions**, select "Restrict key" and allow only Places API (New) and Maps Embed API.

Google gives **$200/month of free credit** which is far more than a single user will ever consume — for personal planning use, this is effectively free.

### 2. Google Maps Embed API — `VITE_GOOGLE_MAPS_EMBED_KEY`

You can reuse the same key from step 1 (since you already enabled both APIs), or create a second key restricted only to the Embed API. The Embed API has **no usage cost** for personal use.

### 3. Anthropic API key — `ANTHROPIC_API_KEY` (server-side only)

1. Sign up at https://console.anthropic.com/.
2. Settings → API Keys → Create Key.
3. Set it as `ANTHROPIC_API_KEY` (do NOT prefix with `VITE_` — that would expose it to the browser).
4. Add a small amount of credit (~$5 is enough for hundreds of trip plans).

---

## Deploying to Vercel (under 5 minutes)

1. Push this repo to GitHub.
2. Go to https://vercel.com/new and import the repo.
3. Vercel auto-detects Vite. Leave defaults.
4. **Environment Variables** section — add all three:
   - `VITE_GOOGLE_PLACES_API_KEY`
   - `VITE_GOOGLE_MAPS_EMBED_KEY`
   - `ANTHROPIC_API_KEY`
5. Click **Deploy**.
6. After deploy, go to your Google Cloud Console and add your `https://your-app.vercel.app/*` URL to the API key referrer restrictions.

That's it.

---

## How it works

### Architecture

```
Browser (React + Vite)
   │
   ├─► Google Places API (New) — direct fetch with referrer-restricted key
   ├─► Google Maps Embed iframe
   └─► /api/claude (Vercel serverless function)
           │
           └─► Anthropic SDK (claude-opus-4-7) with prompt caching
```

### Where Claude is used

All Claude calls go through `api/claude.js` so the Anthropic API key never reaches the browser. The system prompt is sent with `cache_control: { type: 'ephemeral' }` so subsequent calls within ~5 minutes pay only for the tiny per-call user message — keeping cost in fractions of a cent.

| Task | Where | Cost per session |
|---|---|---|
| Hotel "why this place" summaries | Hotels tab (top 8) | ~$0.005 |
| Activity / dining / sight descriptions | When Places returns no editorial summary | ~$0.005 |
| Trip overview blurb | Top of results banner | ~$0.001 |
| Best time to visit card | My Trip tab | ~$0.002 |
| Packing list (smart, tailored) | My Trip tab | ~$0.004 |

**Total per planning session: well under $0.05.** A heavy user planning 20 trips a month would spend roughly $1 in Anthropic credit.

### Persistence

Everything lives in `localStorage` under `vacaytoday.trips`:
- Last searched destination, dates, airport, budget
- All saved hotels / flights / activities / dining / sights
- Trip notes (autosaved on every keystroke)
- Multiple named trips via the dropdown in the header

### Share links

The **Copy Share Link** button on My Trip encodes the trip state into a base64 URL hash (`#trip=...`). Opening that link on any device imports the trip into the recipient's localStorage.

### PDF export

Uses `jsPDF` client-side — no server roundtrip. Generates a clean single-page itinerary with budget breakdown, all saved items, packing list, and notes.

---

## Project structure

```
api/
  claude.js              Vercel serverless function — Claude proxy with caching
src/
  App.jsx                Tab routing + trip overview
  main.jsx               React entry
  index.css              Full theme
  hooks/
    useTripState.js      Multi-trip state + localStorage sync
  lib/
    placesApi.js         Google Places (New) v1 client
    claudeApi.js         Browser-side client for /api/claude
    storage.js           localStorage + share-link encode/decode
    pdf.js               jsPDF itinerary generator
  components/
    Header.jsx           Inputs + trip switcher
    BudgetBar.jsx        Live multi-segment budget bar
    Tabs.jsx
    HotelsTab.jsx        Includes shared SortButtons / EmptyHint / ErrorBox
    FlightsTab.jsx       Google Flights deep-link + manual cost input
    ActivitiesTab.jsx
    DiningTab.jsx
    SightsTab.jsx
    MyTripTab.jsx        Planning hub: budget, best-time, packing, notes, export, share
    PlaceCard.jsx        Shared card with photo + heart + badges
    SkeletonCard.jsx     Loading state
    MapEmbed.jsx         Google Maps Embed iframe
vercel.json
vite.config.js           Vite + tiny dev plugin to handle /api/claude locally
.env.example
```

---

## Notes

- The Places API doesn't expose hotel pricing, so nightly rates are estimated from `rating` + `priceLevel` via `estimateNightlyRate()` in `placesApi.js`. Swap this for a real pricing API (e.g. Booking.com, RapidAPI Hotels) if you want true rates.
- Flight skeleton cards are intentional UI placeholders — the actual search happens on Google Flights via the deep-link button.
- The page title is "VoyageFind – Vacation Planner" as specified in the brief.
