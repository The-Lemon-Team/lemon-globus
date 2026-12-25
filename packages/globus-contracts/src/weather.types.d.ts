export type GlobusWeatherConditionId = 'clear' | 'partly-cloudy' | 'cloudy' | 'fog' | 'drizzle' | 'rain' | 'storm' | 'snow';
export interface GlobusWeatherSnapshot {
    readonly condition: GlobusWeatherConditionId;
    readonly label: string;
    readonly icon: string;
    readonly temperatureC: number;
    readonly apparentTempC: number;
    readonly humidityPct: number;
    readonly windSpeedKmh: number;
    readonly windDirectionDeg: number;
    readonly precipitationMm: number;
    readonly past3DaysPrecipMm: number;
    readonly cloudCoverPct: number;
    readonly isDay: boolean;
    readonly weatherCode: number;
    readonly updatedAt: string;
    readonly source: 'live' | 'fallback' | 'simulated';
}
export interface GlobusWeatherPresetOption {
    readonly id: GlobusWeatherConditionId | 'live';
    readonly label: string;
    readonly icon: string;
}
