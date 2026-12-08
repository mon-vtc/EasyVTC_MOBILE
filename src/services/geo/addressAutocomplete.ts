// ══════════════════════════════════════════════════════════════════════════════
// Autocomplétion d'adresses — Nominatim (OpenStreetMap), service public gratuit.
// https://nominatim.org/release-docs/develop/api/Search/
// ══════════════════════════════════════════════════════════════════════════════

export interface AddressSuggestion {
  label:     string;
  latitude:  number;
  longitude: number;
}

const NOMINATIM_URL = 'https://nominatim.openstreetmap.org/search';

const ALLOWED_COUNTRY_CODES = [
  'fr', 'be', 'de', 'es', 'it', 'lu', 'nl', 'pt', 'gb', 'ie',
  'ch', 'at', 'dk', 'se', 'no', 'fi', 'is',
  'pl', 'cz', 'sk', 'hu', 'si', 'hr', 'ro', 'bg', 'gr',
  'ee', 'lv', 'lt', 'mt', 'cy',
  'mc', 'ad', 'sm', 'va', 'li',
];

const SERVICE_AREA = { latMin: 41, latMax: 51.6, lonMin: -5.8, lonMax: 10.5 };

export function isInServiceArea(latitude: number, longitude: number): boolean {
  return (
    latitude  >= SERVICE_AREA.latMin && latitude  <= SERVICE_AREA.latMax &&
    longitude >= SERVICE_AREA.lonMin && longitude <= SERVICE_AREA.lonMax
  );
}

export async function searchAddress(
  query: string,
  signal?: AbortSignal,
): Promise<AddressSuggestion[]> {
  const trimmed = query.trim();
  if (trimmed.length < 3) return [];

  const q = encodeURIComponent(trimmed);
  const codes = ALLOWED_COUNTRY_CODES.join(',');
  const url =
    `${NOMINATIM_URL}?q=${q}&format=jsonv2&addressdetails=1&limit=5` +
    `&countrycodes=${codes}&accept-language=fr`;

  try {
    const res = await fetch(url, {
      signal,
      headers: { 'User-Agent': 'EazyVTC-Mobile/1.0' },
    });
    if (!res.ok) {
      console.warn('[Nominatim] HTTP', res.status);
      return [];
    }
    const data: any[] = await res.json();

    return data
      .map((item) => ({
        label:     item.display_name as string,
        latitude:  parseFloat(item.lat),
        longitude: parseFloat(item.lon),
      }))
      .filter((s) => s.label && !isNaN(s.latitude) && !isNaN(s.longitude));
  } catch (err: any) {
    if (err?.name !== 'AbortError') {
      console.warn('[Nominatim] fetch error:', err?.message ?? err);
    }
    return [];
  }
}
