export type GlobusCameraMode = 'free-globe' | 'locked-region';
/**
 * Optional camera constraints for region-locked globe experiences (e.g. alekseevskaya-city),
 * where the zoomed-out globe provides geographic context without allowing free planetary spin.
 */
export interface GlobusCameraConstraints {
    readonly mode: GlobusCameraMode;
    readonly lockCenter?: {
        readonly lat: number;
        readonly lon: number;
    };
    /** Max angular offset (degrees) user can drag away from `lockCenter` in locked-region mode. */
    readonly maxAngularOffsetDeg?: number;
    /** Disables idle auto-rotation and free planetary spinning when false. */
    readonly allowFreeSpin?: boolean;
    readonly minZoom?: number;
    readonly maxZoom?: number;
    readonly initialZoom?: number;
    /** Optional zoom threshold where host apps transition from globe overview to a detailed 2.5D local map. */
    readonly detailTransitionZoom?: number;
}
export interface GlobusCameraState {
    readonly lat: number;
    readonly lon: number;
    readonly zoom: number;
}
