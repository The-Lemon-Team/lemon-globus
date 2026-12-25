/** Canonical WGS84 geographic anchor shared across Lemon Globus consumers. */
export interface GlobusGeoPoint {
  readonly lat: number;
  readonly lon: number;
  readonly label?: string | null;
  readonly country?: string | null;
}

export interface GlobusCityPreset extends GlobusGeoPoint {
  readonly id: string;
  readonly label: string;
  readonly country: string;
  readonly emoji: string;
}

function roundCoord(value: number, digits = 5): number {
  const factor = 10 ** digits;
  return Math.round(value * factor) / factor;
}

/** Validates and normalizes an arbitrary geo object to canonical WGS84 bounds. */
export function normalizeGlobusGeo(raw: unknown): GlobusGeoPoint | null {
  if (!raw || typeof raw !== 'object') return null;
  const obj = raw as Record<string, unknown>;
  const lat = Number(obj['lat']);
  const lon = Number(obj['lon']);
  if (!Number.isFinite(lat) || !Number.isFinite(lon)) return null;
  if (lat < -90 || lat > 90 || lon < -180 || lon > 180) return null;
  const label = typeof obj['label'] === 'string' ? obj['label'].trim().slice(0, 120) || null : null;
  const country = typeof obj['country'] === 'string' ? obj['country'].trim().slice(0, 80) || null : null;
  return {
    lat: roundCoord(lat, 5),
    lon: roundCoord(lon, 5),
    label,
    country,
  };
}

const INLINE_GEO_RE = /@geo\(\s*(-?\d+(?:\.\d+)?)\s*,\s*(-?\d+(?:\.\d+)?)(?:\s*,\s*([^)]+))?\s*\)/i;
const RAW_COORDS_RE = /^\s*(-?\d{1,2}(?:\.\d+)?)\s*[,;\s]\s*(-?\d{1,3}(?:\.\d+)?)\s*$/;

/** Parses `@geo(lat, lon, label)` inline markers or a raw `lat, lon` pair. */
export function parseGlobusGeoText(raw?: string | null): GlobusGeoPoint | null {
  if (!raw) return null;
  const inline = INLINE_GEO_RE.exec(raw);
  if (inline) {
    return normalizeGlobusGeo({
      lat: Number(inline[1]),
      lon: Number(inline[2]),
      label: inline[3]?.trim() || null,
    });
  }
  const pair = RAW_COORDS_RE.exec(raw);
  if (pair) {
    return normalizeGlobusGeo({
      lat: Number(pair[1]),
      lon: Number(pair[2]),
    });
  }
  return null;
}

export function formatGeoCoords(geo: Pick<GlobusGeoPoint, 'lat' | 'lon'>): string {
  const latDir = geo.lat >= 0 ? 'N' : 'S';
  const lonDir = geo.lon >= 0 ? 'E' : 'W';
  return `${Math.abs(geo.lat).toFixed(2)}°${latDir}, ${Math.abs(geo.lon).toFixed(2)}°${lonDir}`;
}
