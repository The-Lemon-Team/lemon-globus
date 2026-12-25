export type LocalMapLonLat = readonly [number, number];
export type LocalMapBuildingRole = 'residential' | 'civic' | 'culture' | 'school' | 'medical' | 'shop' | 'industrial';
export interface LocalMapGeoBounds {
    readonly minLat: number;
    readonly maxLat: number;
    readonly minLon: number;
    readonly maxLon: number;
}
export interface LocalMapBuilding {
    readonly id: string;
    readonly ring: readonly LocalMapLonLat[];
    readonly cx: number;
    readonly cy: number;
    readonly levels: number;
    readonly role: LocalMapBuildingRole;
    readonly name?: string;
    readonly addr?: string;
    readonly area: number;
    readonly hours?: string;
    readonly tags?: readonly string[];
}
export interface LocalMapRoad {
    readonly tier: 1 | 2 | 3;
    readonly name?: string;
    readonly bridge?: boolean;
    readonly pts: readonly LocalMapLonLat[];
}
export interface LocalMapForestPoly {
    readonly id: string;
    readonly pine: boolean;
    readonly ring: readonly LocalMapLonLat[];
}
export interface LocalMapWaterPoly {
    readonly id: string;
    readonly name?: string;
    readonly ring: readonly LocalMapLonLat[];
}
export interface LocalMapScreenPt {
    readonly x: number;
    readonly y: number;
}
/**
 * Extensible overlay layer contract for city/village apps (e.g. power grid for Electrician,
 * shop opening-hours badges, fishing/foraging hotspots, transit routes).
 */
export interface LocalMapOverlayLayer {
    readonly id: string;
    readonly label: string;
    readonly icon: string;
    readonly accentColor: string;
    readonly activeByDefault?: boolean;
    readonly archetypeIds?: readonly string[];
}
