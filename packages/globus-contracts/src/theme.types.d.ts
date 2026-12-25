export type GlobusThemeId = 'realistic' | 'cartoon' | 'pastel' | 'night';
export interface GlobusThemePalette {
    readonly id: GlobusThemeId;
    readonly label: string;
    readonly icon: string;
    readonly isDark: boolean;
    /** Switches between realistic atmospheric Earth shading vs cel-shaded cartoon style. */
    readonly realisticShading: boolean;
    readonly bgStops: readonly [string, string, string];
    readonly starColor: string;
    readonly haloInner: string;
    readonly haloOuter: string;
    readonly oceanStops: readonly [string, string, string];
    readonly oceanSpecular: string;
    readonly oceanShadow: string;
    readonly oceanRimStroke: string;
    readonly graticuleColor: string;
    readonly waveColor: string;
    readonly coastGlow: string;
    readonly coastStroke: string;
    readonly countryPalette: readonly string[];
    readonly countryBorder: string;
    readonly countryNoteFill: string;
    readonly countryHoverFill: string;
    readonly countryActiveFill: string;
    readonly countryActiveBorder: string;
    readonly countryLabelInk: string;
    readonly countryLabelHalo: string;
    readonly biomes: {
        readonly meadow: string;
        readonly tropical: string;
        readonly ice: string;
        readonly desert: string;
    };
    readonly mountainRock: string;
    readonly mountainSnow: string;
    readonly treeCrown: string;
    readonly treeTrunk: string;
    readonly cloudFill: string;
    readonly cloudShadow: string;
    readonly moonFill: string;
    readonly moonCrater: string;
    readonly arcFallback: string;
    readonly labelBg: string;
    readonly labelInk: string;
    readonly labelBorder: string;
}
