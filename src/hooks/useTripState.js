import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  blankTrip, loadAll, saveAll, getActiveId, setActiveId,
  upsertTrip, deleteTrip as deleteTripStore, tripFromShare,
} from '../lib/storage.js';

export function useTripState() {
  const [trips, setTrips] = useState({});
  const [activeId, _setActiveId] = useState(null);

  // Initial load — restore trips, hydrate share link if present
  useEffect(() => {
    let all = loadAll();
    let id = getActiveId();

    // Hash share link: #trip=base64
    const hash = window.location.hash;
    const sharedMatch = hash.match(/trip=([^&]+)/);
    if (sharedMatch) {
      const shared = tripFromShare(sharedMatch[1]);
      if (shared) {
        all[shared.id] = shared;
        id = shared.id;
        // Clear hash so refresh doesn't re-import
        history.replaceState(null, '', window.location.pathname);
      }
    }

    if (!id || !all[id]) {
      // Bootstrap a starter trip
      if (Object.keys(all).length === 0) {
        const t = blankTrip('My First Trip');
        all[t.id] = t;
        id = t.id;
      } else {
        id = Object.keys(all)[0];
      }
    }
    saveAll(all);
    setActiveId(id);
    setTrips(all);
    _setActiveId(id);
  }, []);

  const trip = trips[activeId];

  const updateTrip = useCallback((patch) => {
    setTrips((prev) => {
      const cur = prev[activeId];
      if (!cur) return prev;
      const next = typeof patch === 'function' ? patch(cur) : { ...cur, ...patch };
      const all = { ...prev, [activeId]: next };
      upsertTrip(next);
      return all;
    });
  }, [activeId]);

  const switchTrip = useCallback((id) => {
    if (!trips[id]) return;
    setActiveId(id);
    _setActiveId(id);
  }, [trips]);

  const createTrip = useCallback((name) => {
    const t = blankTrip(name || `Trip ${Object.keys(trips).length + 1}`);
    setTrips((prev) => {
      const all = { ...prev, [t.id]: t };
      saveAll(all);
      return all;
    });
    setActiveId(t.id);
    _setActiveId(t.id);
  }, [trips]);

  const renameTrip = useCallback((name) => {
    updateTrip({ name });
  }, [updateTrip]);

  const deleteTrip = useCallback((id) => {
    setTrips((prev) => {
      const all = { ...prev };
      delete all[id];
      deleteTripStore(id);
      if (id === activeId) {
        const remaining = Object.keys(all);
        if (remaining.length) {
          setActiveId(remaining[0]);
          _setActiveId(remaining[0]);
        } else {
          const t = blankTrip('New Trip');
          all[t.id] = t;
          saveAll(all);
          setActiveId(t.id);
          _setActiveId(t.id);
        }
      }
      return all;
    });
  }, [activeId]);

  // ---- Saved-items helpers ----
  const saveHotel = (hotel) => updateTrip((t) => ({
    ...t,
    saved: { ...t.saved, hotel },
  }));

  const removeHotel = () => updateTrip((t) => ({
    ...t,
    saved: { ...t.saved, hotel: null },
  }));

  const setFlightCost = (n) => updateTrip((t) => ({
    ...t,
    saved: { ...t.saved, flightCost: Number(n) || 0 },
  }));

  const addSavedItem = (kind, item) => updateTrip((t) => {
    const exists = t.saved[kind].some((x) => x.id === item.id);
    if (exists) return t;
    return { ...t, saved: { ...t.saved, [kind]: [...t.saved[kind], item] } };
  });

  const removeSavedItem = (kind, id) => updateTrip((t) => ({
    ...t,
    saved: { ...t.saved, [kind]: t.saved[kind].filter((x) => x.id !== id) },
  }));

  const updateSavedItem = (kind, id, patch) => updateTrip((t) => ({
    ...t,
    saved: {
      ...t.saved,
      [kind]: t.saved[kind].map((x) => (x.id === id ? { ...x, ...patch } : x)),
    },
  }));

  return useMemo(() => ({
    trips, trip, activeId,
    updateTrip, switchTrip, createTrip, renameTrip, deleteTrip,
    saveHotel, removeHotel, setFlightCost,
    addSavedItem, removeSavedItem, updateSavedItem,
  }), [trips, trip, activeId, updateTrip, switchTrip, createTrip, renameTrip, deleteTrip]);
}

export function nightsBetween(checkIn, checkOut) {
  if (!checkIn || !checkOut) return 0;
  const a = new Date(checkIn);
  const b = new Date(checkOut);
  const ms = b - a;
  return Math.max(0, Math.round(ms / 86400000));
}
