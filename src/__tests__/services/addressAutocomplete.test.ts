import { searchAddress, isInServiceArea } from '../../services/geo/addressAutocomplete';

describe('searchAddress (Nominatim)', () => {
  const originalFetch = global.fetch;

  afterEach(() => {
    global.fetch = originalFetch;
    jest.restoreAllMocks();
  });

  it('retourne un tableau vide si la requête fait moins de 3 caractères', async () => {
    const fetchMock = jest.fn();
    global.fetch = fetchMock as any;

    const results = await searchAddress('ab');

    expect(results).toEqual([]);
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('extrait display_name et lat/lon depuis la réponse Nominatim', async () => {
    global.fetch = jest.fn().mockResolvedValue({
      ok: true,
      json: async () => ([
        {
          lat: '48.8566',
          lon: '2.3522',
          display_name: '12, Rue de Rivoli, Paris, Île-de-France, France',
          address: { country_code: 'fr' },
        },
      ]),
    }) as any;

    const results = await searchAddress('12 rue de Rivoli');

    expect(results).toEqual([
      { label: '12, Rue de Rivoli, Paris, Île-de-France, France', latitude: 48.8566, longitude: 2.3522 },
    ]);
  });

  it('retourne un tableau vide si la réponse HTTP est en erreur', async () => {
    global.fetch = jest.fn().mockResolvedValue({ ok: false, status: 500 }) as any;

    const results = await searchAddress('Rabat Maroc');

    expect(results).toEqual([]);
  });

  it('retourne un tableau vide si fetch lève une exception (réseau, requête annulée)', async () => {
    global.fetch = jest.fn().mockRejectedValue(new Error('network error')) as any;

    const results = await searchAddress('Rabat Maroc');

    expect(results).toEqual([]);
  });

  it('filtre les entrées sans coordonnées valides', async () => {
    global.fetch = jest.fn().mockResolvedValue({
      ok: true,
      json: async () => ([
        { lat: 'invalid', lon: '2.0', display_name: 'Bad entry' },
        { lat: '45.7640', lon: '4.8357', display_name: 'Bellecour, Lyon, France' },
      ]),
    }) as any;

    const results = await searchAddress('Bellecour Lyon');

    expect(results).toEqual([
      { label: 'Bellecour, Lyon, France', latitude: 45.7640, longitude: 4.8357 },
    ]);
  });
});

describe('isInServiceArea', () => {
  it('accepte Paris, CDG, Nice, Ajaccio et Bruxelles', () => {
    expect(isInServiceArea(48.8566, 2.3522)).toBe(true);
    expect(isInServiceArea(49.0097, 2.5479)).toBe(true);
    expect(isInServiceArea(43.7102, 7.262)).toBe(true);
    expect(isInServiceArea(41.9192, 8.7386)).toBe(true);
    expect(isInServiceArea(50.8503, 4.3517)).toBe(true);
  });

  it("rejette un géocodage aberrant à l'étranger (Grèce, USA, Dakar)", () => {
    expect(isInServiceArea(37.9838, 23.7275)).toBe(false);
    expect(isInServiceArea(40.7128, -74.006)).toBe(false);
    expect(isInServiceArea(14.7167, -17.4677)).toBe(false);
  });
});
