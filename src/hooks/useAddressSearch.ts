import { useEffect, useRef, useState } from 'react';
import { searchAddress, AddressSuggestion } from '../services/geo/addressAutocomplete';

const DEBOUNCE_MS = 500;

export function useAddressSearch(query: string, active: boolean) {
  const [suggestions, setSuggestions] = useState<AddressSuggestion[]>([]);
  const [isSearching, setIsSearching] = useState(false);
  const [debugInfo, setDebugInfo] = useState('');
  const abortRef = useRef<AbortController | null>(null);

  useEffect(() => {
    if (!active || query.trim().length < 3) {
      setSuggestions([]);
      setIsSearching(false);
      return;
    }

    setIsSearching(true);
    setDebugInfo(`recherche: "${query.trim()}"...`);
    const timer = setTimeout(async () => {
      abortRef.current?.abort();
      const controller = new AbortController();
      abortRef.current = controller;

      try {
        const results = await searchAddress(query, controller.signal);
        if (!controller.signal.aborted) {
          setSuggestions(results);
          setIsSearching(false);
          setDebugInfo(`${results.length} résultat(s) pour "${query.trim()}"`);
        }
      } catch (err: any) {
        if (!controller.signal.aborted) {
          setIsSearching(false);
          setDebugInfo(`erreur: ${err?.message ?? 'inconnue'}`);
        }
      }
    }, DEBOUNCE_MS);

    return () => {
      clearTimeout(timer);
      abortRef.current?.abort();
    };
  }, [query, active]);

  return { suggestions, isSearching, debugInfo };
}
