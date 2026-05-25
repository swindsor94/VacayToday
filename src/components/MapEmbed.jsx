// Google Maps Embed API — free, no quota for personal use.
// Renders an iframe map centered on the search query.

const KEY = import.meta.env.VITE_GOOGLE_MAPS_EMBED_KEY;

export function MapEmbed({ query }) {
  if (!KEY || !query) return null;
  const src = `https://www.google.com/maps/embed/v1/search?key=${KEY}&q=${encodeURIComponent(query)}`;
  return (
    <div className="map-embed">
      <iframe
        title={`Map of ${query}`}
        src={src}
        loading="lazy"
        referrerPolicy="no-referrer-when-downgrade"
        allowFullScreen
      />
    </div>
  );
}
