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
/** Validates and normalizes an arbitrary geo object to canonical WGS84 bounds. */
export declare function normalizeGlobusGeo(raw: unknown): GlobusGeoPoint | null;
/** Parses `@geo(lat, lon, label)` inline markers or a raw `lat, lon` pair. */
export declare function parseGlobusGeoText(raw?: string | null): GlobusGeoPoint | null;
export declare function formatGeoCoords(geo: Pick<GlobusGeoPoint, 'lat' | 'lon'>): string;
