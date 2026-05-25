import { useEffect, useRef, useState } from 'react';
import { autocompleteDestinations } from '../lib/placesApi.js';

const DEBOUNCE_MS = 250;

export function DestinationInput({ value, onChange, placeholder = 'Maui, Hawaii' }) {
  const [suggestions, setSuggestions] = useState([]);
  const [open, setOpen] = useState(false);
  const [highlight, setHighlight] = useState(0);
  const [loading, setLoading] = useState(false);
  const wrapRef = useRef(null);
  const inputRef = useRef(null);
  const lastSelectedRef = useRef(value);

  // Debounced autocomplete fetch
  useEffect(() => {
    // Don't query if the input matches the last thing the user picked
    if (!value || value === lastSelectedRef.current) {
      setSuggestions([]);
      return;
    }
    if (value.trim().length < 2) {
      setSuggestions([]);
      return;
    }

    const controller = new AbortController();
    const t = setTimeout(async () => {
      setLoading(true);
      try {
        const list = await autocompleteDestinations(value, { signal: controller.signal });
        setSuggestions(list);
        setHighlight(0);
      } catch (e) {
        if (e.name !== 'AbortError') console.warn('autocomplete failed:', e.message);
      } finally {
        setLoading(false);
      }
    }, DEBOUNCE_MS);

    return () => {
      clearTimeout(t);
      controller.abort();
    };
  }, [value]);

  // Close on outside click
  useEffect(() => {
    const onDown = (e) => {
      if (wrapRef.current && !wrapRef.current.contains(e.target)) setOpen(false);
    };
    document.addEventListener('mousedown', onDown);
    return () => document.removeEventListener('mousedown', onDown);
  }, []);

  const select = (s) => {
    const picked = s.full || `${s.primary}${s.secondary ? ', ' + s.secondary : ''}`;
    lastSelectedRef.current = picked;
    onChange(picked);
    setOpen(false);
    setSuggestions([]);
    inputRef.current?.blur();
  };

  const onKeyDown = (e) => {
    if (!open || !suggestions.length) {
      if (e.key === 'ArrowDown' && suggestions.length) { setOpen(true); }
      return;
    }
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      setHighlight((h) => Math.min(h + 1, suggestions.length - 1));
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      setHighlight((h) => Math.max(h - 1, 0));
    } else if (e.key === 'Enter') {
      e.preventDefault();
      select(suggestions[highlight]);
    } else if (e.key === 'Escape') {
      setOpen(false);
    }
  };

  const showDropdown = open && (suggestions.length > 0 || loading);

  return (
    <div className="autocomplete" ref={wrapRef}>
      <input
        ref={inputRef}
        type="text"
        value={value}
        placeholder={placeholder}
        onChange={(e) => { onChange(e.target.value); setOpen(true); }}
        onFocus={() => setOpen(true)}
        onKeyDown={onKeyDown}
        autoComplete="off"
        spellCheck="false"
      />
      {showDropdown && (
        <ul className="autocomplete-list" role="listbox">
          {loading && !suggestions.length && (
            <li className="autocomplete-empty">Searching…</li>
          )}
          {suggestions.map((s, i) => (
            <li
              key={s.id}
              role="option"
              aria-selected={i === highlight}
              className={`autocomplete-item ${i === highlight ? 'hi' : ''}`}
              onMouseDown={(e) => { e.preventDefault(); select(s); }}
              onMouseEnter={() => setHighlight(i)}
            >
              <span className="ac-primary">{s.primary}</span>
              {s.secondary && <span className="ac-secondary">{s.secondary}</span>}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
