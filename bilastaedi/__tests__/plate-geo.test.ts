import { formatPlate, normalizePlate, validatePlate } from '../src/domain/plate';
import { pointInPolygon, suggestZone, type ZoneFeatureCollection } from '../src/domain/geo';
import zonesGeo from '../src/config/zones.geo.json';
import { ZONES } from '../src/config/tariffs';

describe('bílnúmer', () => {
  it.each(['AB123', 'ab123', 'AB-123', 'AB 123', ' ab - 123 ', 'ABC12', 'AB-C12'])('samþykkir %s', (input) => {
    const r = validatePlate(input);
    expect(r.ok).toBe(true);
  });

  it('staðlar í hástafi án bila', () => {
    expect(normalizePlate('ab-123')).toBe('AB123');
    expect(normalizePlate('ab 1 2 3')).toBe('AB123');
  });

  it.each(['', 'A1234', 'AB12', 'AB1234', '12345', 'ABCDE', 'AB_123'])('hafnar %s', (input) => {
    expect(validatePlate(input).ok).toBe(false);
  });

  it('gefur ástæðu', () => {
    expect(validatePlate('  ')).toEqual({ ok: false, reason: 'empty' });
    expect(validatePlate('X')).toEqual({ ok: false, reason: 'format' });
  });

  it('einkanúmer aðeins ef leyft', () => {
    expect(validatePlate('ÞÓR').ok).toBe(false);
    expect(validatePlate('þór', true)).toEqual({ ok: true, plate: 'ÞÓR', kind: 'personal' });
  });

  it('birtir með bili', () => {
    expect(formatPlate('AB123')).toBe('AB 123');
    expect(formatPlate('ÞÓR')).toBe('ÞÓR');
  });
});

describe('svæðatillaga', () => {
  const square: ZoneFeatureCollection = {
    type: 'FeatureCollection',
    features: [
      {
        type: 'Feature',
        properties: { zoneId: 'OUT', priority: 1 },
        geometry: { type: 'Polygon', coordinates: [[[0, 0], [10, 0], [10, 10], [0, 10], [0, 0]]] },
      },
      {
        type: 'Feature',
        properties: { zoneId: 'IN', priority: 2 },
        geometry: { type: 'Polygon', coordinates: [[[4, 4], [6, 4], [6, 6], [4, 6], [4, 4]]] },
      },
    ],
  };

  it('finnur innsta svæðið eftir priority', () => {
    expect(suggestZone(5, 5, square)).toBe('IN');
    expect(suggestZone(1, 1, square)).toBe('OUT');
    expect(suggestZone(20, 20, square)).toBeNull();
  });

  it('virðir göt í polygon', () => {
    const rings: [number, number][][] = [
      [[0, 0], [10, 0], [10, 10], [0, 10]],
      [[4, 4], [6, 4], [6, 6], [4, 6]],
    ];
    expect(pointInPolygon([5, 5], rings)).toBe(false);
    expect(pointInPolygon([1, 1], rings)).toBe(true);
  });

  it('staðgengilsgögnin: Lækjartorg → P1, langt í burtu → ekkert', () => {
    const geo = zonesGeo as unknown as ZoneFeatureCollection;
    expect(suggestZone(64.1475, -21.9355, geo)).toBe('P1');
    expect(suggestZone(64.1, -21.8, geo)).toBeNull();
  });

  it('öll svæði í GeoJSON eru til í gjaldskrá', () => {
    const ids = new Set(ZONES.map((z) => z.id));
    for (const f of (zonesGeo as unknown as ZoneFeatureCollection).features) {
      expect(ids.has(f.properties.zoneId)).toBe(true);
    }
  });
});

import { parseExpiry } from '../src/domain/card';

describe('gildistími korts', () => {
  const now = new Date(Date.UTC(2026, 11, 4));
  it('les MM/ÁÁ', () => {
    expect(parseExpiry('12/29', now)).toEqual({ month: 12, year: 2029 });
    expect(parseExpiry('0130', now)).toEqual({ month: 1, year: 2030 });
    expect(parseExpiry('12/26', now)).toEqual({ month: 12, year: 2026 });
  });
  it('hafnar ógildu og útrunnu', () => {
    expect(parseExpiry('13/29', now)).toBeNull();
    expect(parseExpiry('11/26', now)).toBeNull();
    expect(parseExpiry('abc', now)).toBeNull();
  });
});
