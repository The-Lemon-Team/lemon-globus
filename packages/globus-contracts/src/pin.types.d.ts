import { GlobusGeoPoint } from './geo.types';
/** Neutral pin item rendered on the 3D globe and listed in the companion sidebar. */
export interface GlobusPin<TData = unknown> {
    readonly id: string;
    readonly lat: number;
    readonly lon: number;
    readonly placeLabel: string;
    readonly country: string | null;
    readonly title: string;
    readonly snippet: string;
    readonly emoji: string;
    readonly category: string;
    readonly color: string;
    readonly accentBg: string;
    readonly imageUrl?: string | null;
    readonly pinIconUrl?: string | null;
    readonly occurredMs?: number | null;
    readonly actorName: string;
    readonly dateKey: string | null;
    readonly sortKey: string;
    readonly shortDateLabel: string;
    readonly monthIndex: number | null;
    readonly dateLabel: string;
    readonly tags: readonly string[];
    readonly linkedIds: readonly string[];
    readonly editable?: boolean;
    readonly data?: TData;
}
/** Optional item without geo coordinates shown in the sidebar "Unplaced" tab. */
export interface GlobusUnplacedItem<TData = unknown> {
    readonly id: string;
    readonly title: string;
    readonly snippet?: string;
    readonly actorName: string;
    readonly dateLabel?: string;
    readonly emoji?: string;
    readonly data?: TData;
}
export type GlobusArcsMode = 'links' | 'route' | 'off';
export interface GlobusArc<TData = unknown> {
    readonly id: string;
    readonly from: GlobusPin<TData>;
    readonly to: GlobusPin<TData>;
    readonly color: string;
    readonly dashed: boolean;
    readonly weight: number;
}
export interface GlobusChronicleMonth {
    readonly index: number;
    readonly shortLabel: string;
    count: number;
    firstPinIndex: number;
}
/**
 * Pure JSON entry schema for static/API-free globe apps (e.g. 2026-globus-overview).
 * Adapters convert this directly into `GlobusPin<GlobusDatasetEntry>`.
 */
export interface GlobusDatasetEntry {
    readonly id: string;
    readonly lat: number;
    readonly lon: number;
    readonly title: string;
    readonly snippet?: string;
    readonly placeLabel?: string;
    readonly country?: string | null;
    readonly emoji?: string;
    readonly category?: string;
    readonly color?: string;
    readonly accentBg?: string;
    readonly imageUrl?: string | null;
    readonly pinIconUrl?: string | null;
    readonly actorName?: string;
    readonly dateKey?: string | null;
    readonly time?: string | null;
    readonly tags?: readonly string[];
    readonly linkedIds?: readonly string[];
    readonly url?: string | null;
}
export interface GlobusDataset {
    readonly version: '1.0';
    readonly id: string;
    readonly title: string;
    readonly subtitle?: string;
    readonly year?: number;
    readonly defaultTheme?: 'cartoon' | 'pastel' | 'night' | 'realistic';
    readonly defaultArcsMode?: GlobusArcsMode;
    readonly entries: readonly GlobusDatasetEntry[];
}
export interface GlobusCreateAtGeoEvent {
    readonly geo: GlobusGeoPoint;
    readonly clientX: number;
    readonly clientY: number;
}
export interface GlobusAssignGeoEvent<TData = unknown> {
    readonly itemId: string;
    readonly data?: TData;
    readonly geo: GlobusGeoPoint | null;
}
