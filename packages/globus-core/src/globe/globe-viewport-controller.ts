import {
  GlobusArc as GlobeArcPair,
  GlobusCameraConstraints,
  GlobusPin as GlobePinItem,
  GlobusThemePalette as GlobeThemePalette,
} from '@lemon/globus-contracts';
import { GlobeCanvasRenderer, ProjectedGlobePin } from './globe-canvas-renderer';
import { CartoonCountry, findCountryAt } from './globe-countries-data';
import { clampNum, screenToLatLon, shortestAngleDelta } from './globe-math.utils';

export interface GlobeViewportSnapshot {
  theme: GlobeThemePalette;
  showClouds: boolean;
  showGraticule: boolean;
  showCountries: boolean;
  autoRotate: boolean;
  sidebarOpen: boolean;
  chronicleOpen?: boolean;
  isPickMode: boolean;
  pins: readonly GlobePinItem[];
  arcs: readonly GlobeArcPair[];
  activePinId: string | null;
  activeCountryId: string | null;
  noteCountryIds: ReadonlySet<string>;
  cameraConstraints?: GlobusCameraConstraints | null;
}

export interface GlobePinAnchorPos {
  x: number;
  y: number;
  baseX: number;
  baseY: number;
  stageWidth: number;
  stageHeight: number;
}

function readCssPx(el: HTMLElement, prop: string, fallback: number): number {
  const raw = getComputedStyle(el).getPropertyValue(prop).trim();
  if (!raw) return fallback;
  const parsed = Number.parseFloat(raw);
  return Number.isFinite(parsed) ? parsed : fallback;
}

/** Positions the pin-anchored news popup beside the bouncing pin without touching NgZone. */
export function positionPinPopupElement(
  el: HTMLElement | null | undefined,
  hostEl: HTMLElement,
  pos: GlobePinAnchorPos | null,
  sidebarOpen: boolean,
  chronicleVisible: boolean,
): void {
  if (!el) return;
  if (!pos) {
    el.style.opacity = '0';
    el.style.pointerEvents = 'none';
    return;
  }

  // On mobile portrait screens, dock as a clean bottom sheet via CSS so it never covers the globe center or overlaps panels.
  if (pos.stageWidth <= 640) {
    el.dataset['layout'] = 'sheet';
    el.dataset['side'] = 'bottom';
    el.style.transform = '';
    el.style.maxHeight = '';
    el.style.opacity = '1';
    el.style.pointerEvents = 'auto';
    return;
  }

  el.dataset['layout'] = 'floating';
  const boxW = el.offsetWidth || 308;
  const minLeft = sidebarOpen && pos.stageWidth >= 900 ? 332 : 14;
  const maxLeft = Math.max(minLeft, pos.stageWidth - boxW - 14);
  const gap = 26;

  let side: 'right' | 'left' = 'right';
  let left = pos.x + gap;
  if (left + boxW > pos.stageWidth - 14 && pos.x - gap - boxW >= minLeft) {
    side = 'left';
    left = pos.x - gap - boxW;
  }
  left = Math.max(minLeft, Math.min(maxLeft, left));

  const headerTop = readCssPx(hostEl, '--board-top-clear', 176);
  const bottomClear = readCssPx(hostEl, '--board-bottom-clear', 74);
  const toolbarEl = hostEl.querySelector<HTMLElement>('.globe-toolbar');
  const toolbarH = toolbarEl ? toolbarEl.getBoundingClientRect().height : 40;
  const minTop = headerTop + toolbarH + 12;

  const chronicleEl = chronicleVisible ? hostEl.querySelector<HTMLElement>('.globe-chronicle') : null;
  const chronicleH = chronicleEl ? chronicleEl.getBoundingClientRect().height : chronicleVisible ? 96 : 0;
  const bottomReserve = bottomClear + (chronicleVisible ? chronicleH + 12 : 14);

  const availH = Math.max(120, pos.stageHeight - minTop - bottomReserve);
  el.style.maxHeight = `${Math.floor(availH)}px`;
  const boxH = Math.min(el.offsetHeight || 180, availH);
  const maxTop = Math.max(minTop, pos.stageHeight - bottomReserve - boxH);
  const top = Math.max(minTop, Math.min(maxTop, pos.y - boxH * 0.42));
  const arrowY = Math.max(18, Math.min(boxH - 22, pos.y - top));

  el.dataset['side'] = side;
  el.style.setProperty('--pin-arrow-y', `${Math.round(arrowY)}px`);
  el.style.transform = `translate3d(${Math.round(left)}px, ${Math.round(top)}px, 0)`;
  el.style.opacity = '1';
  el.style.pointerEvents = 'auto';
}

export interface GlobeViewportCallbacks {
  getSnapshot: () => GlobeViewportSnapshot;
  onHoverPin: (payload: { pin: GlobePinItem; x: number; y: number } | null) => void;
  onHoverCountry: (payload: { country: CartoonCountry; x: number; y: number } | null) => void;
  onActivePinPosition?: (pos: GlobePinAnchorPos | null) => void;
  onSelectPin: (pin: GlobePinItem) => void;
  onClearSelection?: () => void;
  onPickGeo: (payload: { lat: number; lon: number; clientX: number; clientY: number }) => void;
  onCameraGeo?: (geo: { lat: number; lon: number }) => void;
  onZoomChange?: (zoom: number) => void;
}

/** Manages 60 FPS rAF rendering, drag inertia, wheel zoom and hit-testing outside Angular NgZone. */
export class GlobeViewportController {
  private readonly renderer = new GlobeCanvasRenderer();
  private ctx: CanvasRenderingContext2D | null = null;
  private resizeObserver: ResizeObserver | null = null;
  private width = 800;
  private height = 600;
  private dpr = 1;
  private rafId = 0;

  private rotLon = (-37.6173 * Math.PI) / 180;
  private rotLat = (42 * Math.PI) / 180;
  private velLon = 0;
  private velLat = 0;
  private zoom = 1;
  private targetZoom = 1;
  private flyActive = false;
  private targetLon = this.rotLon;
  private targetLat = this.rotLat;

  private isDragging = false;
  private activePointers = new Map<number, { x: number; y: number }>();
  private pinchStartDist = 0;
  private pinchStartZoom = 1;
  private pointerDownX = 0;
  private pointerDownY = 0;
  private lastPointerX = 0;
  private lastPointerY = 0;
  private hoveredId: string | null = null;
  private hoveredCountryId: string | null = null;
  private pickHover: { sx: number; sy: number; lat: number; lon: number } | null = null;
  private projectedPins: ProjectedGlobePin[] = [];
  private lastReportedCamKey = '';
  private lastReportedZoom = -1;
  private paused = false;

  constructor(
    private readonly host: HTMLElement,
    private readonly canvas: HTMLCanvasElement,
    private readonly callbacks: GlobeViewportCallbacks,
  ) {}

  start(): void {
    this.ctx = this.canvas.getContext('2d', { alpha: false });
    const constraints = this.callbacks.getSnapshot().cameraConstraints;
    if (constraints?.mode === 'locked-region' && constraints.lockCenter) {
      this.rotLon = (-constraints.lockCenter.lon * Math.PI) / 180;
      this.rotLat = (constraints.lockCenter.lat * Math.PI) / 180;
      this.targetLon = this.rotLon;
      this.targetLat = this.rotLat;
    }
    if (typeof constraints?.initialZoom === 'number') {
      const z = this.clampZoom(constraints.initialZoom, constraints);
      this.zoom = z;
      this.targetZoom = z;
    }
    this.handleResize();
    this.resizeObserver = typeof ResizeObserver === 'undefined' ? null : new ResizeObserver(this.handleResize);
    this.resizeObserver?.observe(this.host);
    window.addEventListener('resize', this.handleResize, { passive: true });
    this.canvas.addEventListener('pointerdown', this.onPointerDown);
    this.canvas.addEventListener('pointerleave', this.onPointerLeave);
    window.addEventListener('pointermove', this.onPointerMove, { passive: true });
    window.addEventListener('pointerup', this.onPointerUp);
    window.addEventListener('pointercancel', this.onPointerUp);
    this.canvas.addEventListener('wheel', this.onWheel, { passive: false });
    this.rafId = requestAnimationFrame(this.renderLoop);
  }

  destroy(): void {
    cancelAnimationFrame(this.rafId);
    this.resizeObserver?.disconnect();
    window.removeEventListener('resize', this.handleResize);
    this.canvas.removeEventListener('pointerdown', this.onPointerDown);
    this.canvas.removeEventListener('pointerleave', this.onPointerLeave);
    window.removeEventListener('pointermove', this.onPointerMove);
    window.removeEventListener('pointerup', this.onPointerUp);
    window.removeEventListener('pointercancel', this.onPointerUp);
    this.canvas.removeEventListener('wheel', this.onWheel);
  }

  flyTo(lat: number, lon: number, zoomTarget?: number): void {
    const constraints = this.callbacks.getSnapshot().cameraConstraints;
    const clamped = this.clampLatLon(lat, lon, constraints);
    this.targetLon = (-clamped.lon * Math.PI) / 180;
    this.targetLat = (clamped.lat * Math.PI) / 180;
    if (typeof zoomTarget === 'number') {
      this.targetZoom = this.clampZoom(zoomTarget, constraints);
    }
    this.flyActive = true;
    this.velLon = 0;
    this.velLat = 0;
  }

  setZoom(zoomTarget: number): void {
    const constraints = this.callbacks.getSnapshot().cameraConstraints;
    this.targetZoom = this.clampZoom(zoomTarget, constraints);
  }

  getZoom(): number {
    return this.zoom;
  }

  resetCamera(): void {
    const constraints = this.callbacks.getSnapshot().cameraConstraints;
    this.targetZoom = this.clampZoom(constraints?.initialZoom ?? 1, constraints);
    this.pickHover = null;
    if (constraints?.mode === 'locked-region' && constraints.lockCenter) {
      this.flyTo(constraints.lockCenter.lat, constraints.lockCenter.lon, this.targetZoom);
    } else {
      this.flyTo(35, 30);
    }
  }

  private clampZoom(value: number, constraints?: GlobusCameraConstraints | null): number {
    const minZ = constraints?.minZoom ?? 0.65;
    const maxZ = constraints?.maxZoom ?? 2.25;
    return clampNum(value, minZ, maxZ);
  }

  private clampLatLon(
    lat: number,
    lon: number,
    constraints?: GlobusCameraConstraints | null,
  ): { lat: number; lon: number } {
    if (constraints?.mode !== 'locked-region' || !constraints.lockCenter) {
      return { lat: clampNum(lat, -84, 84), lon };
    }
    const maxDeg = Math.max(0.5, constraints.maxAngularOffsetDeg ?? 10);
    const c = constraints.lockCenter;
    return {
      lat: clampNum(lat, c.lat - maxDeg, c.lat + maxDeg),
      lon: clampNum(lon, c.lon - maxDeg, c.lon + maxDeg),
    };
  }

  private enforceRegionLock(constraints?: GlobusCameraConstraints | null): void {
    if (constraints?.mode !== 'locked-region' || !constraints.lockCenter) return;
    const maxRad = (Math.max(0.5, constraints.maxAngularOffsetDeg ?? 10) * Math.PI) / 180;
    const centerLonRad = (-constraints.lockCenter.lon * Math.PI) / 180;
    const centerLatRad = (constraints.lockCenter.lat * Math.PI) / 180;
    const dLon = shortestAngleDelta(this.rotLon, centerLonRad);
    if (Math.abs(dLon) > maxRad) {
      this.rotLon = centerLonRad + clampNum(dLon, -maxRad, maxRad);
      this.velLon = 0;
    }
    const clampedLat = clampNum(this.rotLat, centerLatRad - maxRad, centerLatRad + maxRad);
    if (clampedLat !== this.rotLat) {
      this.rotLat = clampedLat;
      this.velLat = 0;
    }
  }

  clearPickHover(): void {
    this.pickHover = null;
  }

  setPaused(paused: boolean): void {
    if (this.paused === paused) return;
    this.paused = paused;
    if (paused) {
      cancelAnimationFrame(this.rafId);
      this.rafId = 0;
    } else if (this.ctx) {
      this.handleResize();
      this.rafId = requestAnimationFrame(this.renderLoop);
    }
  }

  private sphereLayout(sidebarOpen: boolean, chronicleOpen = false): { cx: number; cy: number; radius: number } {
    const isDesktopSidebar = sidebarOpen && this.width >= 1024;
    const offsetX = isDesktopSidebar ? 116 : 0;
    const topClear = readCssPx(this.host, '--board-top-clear', 176);
    const bottomClear = readCssPx(this.host, '--board-bottom-clear', 74);
    const toolbarBand = this.width <= 640 ? 96 : 54;
    const topEdge = topClear + toolbarBand;
    const chronicleBand = chronicleOpen ? (this.width <= 640 ? 150 : this.height <= 480 ? 64 : 104) : 12;
    const bottomEdge = this.height - bottomClear - chronicleBand;
    const availH = Math.max(160, bottomEdge - topEdge);
    const availW = Math.max(220, this.width - (isDesktopSidebar ? 320 : 24));
    const cx = this.width / 2 + offsetX;
    const cy = topEdge + availH / 2;
    const radiusScale = this.width <= 640 ? 0.43 : 0.38;
    const baseRadius = Math.min(availW, availH) * radiusScale;
    return { cx, cy, radius: Math.max(92, baseRadius * this.zoom) };
  }

  private readonly handleResize = (): void => {
    const rect = this.host.getBoundingClientRect();
    this.width = Math.max(320, Math.round(rect.width || window.innerWidth));
    this.height = Math.max(320, Math.round(rect.height || window.innerHeight));
    this.dpr = Math.min(window.devicePixelRatio || 1, 2);
    this.canvas.width = Math.floor(this.width * this.dpr);
    this.canvas.height = Math.floor(this.height * this.dpr);
    this.canvas.style.width = `${this.width}px`;
    this.canvas.style.height = `${this.height}px`;
    this.drawCurrentFrame(performance.now());
  };

  private localCoords(e: PointerEvent): { x: number; y: number } {
    const rect = this.canvas.getBoundingClientRect();
    return { x: e.clientX - rect.left, y: e.clientY - rect.top };
  }

  private readonly onPointerDown = (e: PointerEvent): void => {
    if (this.paused) return;
    if (e.button !== 0 && e.pointerType === 'mouse') return;
    this.activePointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (this.activePointers.size === 2) {
      const pts = [...this.activePointers.values()];
      this.pinchStartDist = Math.hypot(pts[1].x - pts[0].x, pts[1].y - pts[0].y) || 1;
      this.pinchStartZoom = this.targetZoom;
      this.isDragging = false;
      this.flyActive = false;
      return;
    }
    this.isDragging = true;
    this.flyActive = false;
    this.pointerDownX = e.clientX;
    this.pointerDownY = e.clientY;
    this.lastPointerX = e.clientX;
    this.lastPointerY = e.clientY;
    this.velLon = 0;
    this.velLat = 0;
  };

  private readonly onPointerMove = (e: PointerEvent): void => {
    if (this.paused) return;
    if (this.activePointers.has(e.pointerId)) {
      this.activePointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
      if (this.activePointers.size === 2 && this.pinchStartDist > 0) {
        const pts = [...this.activePointers.values()];
        const dist = Math.hypot(pts[1].x - pts[0].x, pts[1].y - pts[0].y);
        const constraints = this.callbacks.getSnapshot().cameraConstraints;
        this.targetZoom = this.clampZoom(this.pinchStartZoom * (dist / this.pinchStartDist), constraints);
        return;
      }
    }
    const pt = this.localCoords(e);
    if (this.isDragging) {
      const snapDrag = this.callbacks.getSnapshot();
      const dx = e.clientX - this.lastPointerX;
      const dy = e.clientY - this.lastPointerY;
      this.lastPointerX = e.clientX;
      this.lastPointerY = e.clientY;
      const sens = 0.0045 / this.zoom;
      const locked = snapDrag.cameraConstraints?.mode === 'locked-region';
      const dragScale = locked ? 0.45 : 1;
      this.rotLon += dx * sens * dragScale;
      this.rotLat = clampNum(this.rotLat + dy * sens * dragScale, -Math.PI / 2.15, Math.PI / 2.15);
      this.velLon = locked ? 0 : dx * sens * 0.65;
      this.velLat = locked ? 0 : dy * sens * 0.65;
      this.enforceRegionLock(snapDrag.cameraConstraints);
      if (this.hoveredId !== null) {
        this.hoveredId = null;
        this.callbacks.onHoverPin(null);
      }
      if (this.hoveredCountryId !== null) {
        this.hoveredCountryId = null;
        this.callbacks.onHoverCountry(null);
      }
      return;
    }

    // Ignore hover hit-testing on touch pointers or when cursor is over UI overlays (sidebar, popup, modal, toolbar).
    if (e.pointerType === 'touch' || e.target !== this.canvas) {
      this.clearHoverState();
      return;
    }

    const snap = this.callbacks.getSnapshot();
    const { cx, cy, radius } = this.sphereLayout(snap.sidebarOpen, snap.chronicleOpen);
    if (snap.isPickMode) {
      const geo = screenToLatLon(pt.x, pt.y, cx, cy, radius, this.rotLon, this.rotLat);
      this.pickHover = geo ? { sx: pt.x, sy: pt.y, ...geo } : null;
      this.canvas.style.cursor = geo ? 'crosshair' : 'grab';
      const hoveredC = geo && snap.showCountries ? findCountryAt(geo.lat, geo.lon) : null;
      this.syncHoveredCountry(hoveredC, e.clientX, e.clientY);
      return;
    }

    this.pickHover = null;
    const hit = this.findPinAt(pt.x, pt.y);
    if (hit) {
      this.canvas.style.cursor = 'pointer';
      if (this.hoveredCountryId !== null) {
        this.hoveredCountryId = null;
        this.callbacks.onHoverCountry(null);
      }
      if (this.hoveredId !== hit.pin.id) {
        this.hoveredId = hit.pin.id;
        this.callbacks.onHoverPin({ pin: hit.pin, x: e.clientX, y: e.clientY });
      }
      return;
    }
    if (this.hoveredId !== null) {
      this.hoveredId = null;
      this.canvas.style.cursor = 'grab';
      this.callbacks.onHoverPin(null);
    }
    this.canvas.style.cursor = 'grab';
    if (snap.showCountries) {
      const geo = screenToLatLon(pt.x, pt.y, cx, cy, radius, this.rotLon, this.rotLat);
      const hoveredC = geo ? findCountryAt(geo.lat, geo.lon) : null;
      this.syncHoveredCountry(hoveredC, e.clientX, e.clientY);
    } else if (this.hoveredCountryId !== null) {
      this.hoveredCountryId = null;
      this.callbacks.onHoverCountry(null);
    }
  };

  private clearHoverState(): void {
    if (this.hoveredId !== null) {
      this.hoveredId = null;
      this.callbacks.onHoverPin(null);
    }
    if (this.hoveredCountryId !== null) {
      this.hoveredCountryId = null;
      this.callbacks.onHoverCountry(null);
    }
  }

  private readonly onPointerLeave = (): void => {
    if (!this.isDragging) {
      this.clearHoverState();
    }
  };

  private syncHoveredCountry(country: CartoonCountry | null, clientX: number, clientY: number): void {
    const nextId = country?.id ?? null;
    if (nextId === this.hoveredCountryId && !country) return;
    this.hoveredCountryId = nextId;
    this.callbacks.onHoverCountry(country ? { country, x: clientX, y: clientY } : null);
  }

  private readonly onPointerUp = (e: PointerEvent): void => {
    if (this.paused) return;
    const wasPinch = this.activePointers.size >= 2;
    this.activePointers.delete(e.pointerId);
    if (this.activePointers.size < 2) this.pinchStartDist = 0;
    if (wasPinch || !this.isDragging) {
      this.isDragging = false;
      return;
    }
    this.isDragging = false;
    if (e.type === 'pointercancel') return;
    if (Math.hypot(e.clientX - this.pointerDownX, e.clientY - this.pointerDownY) >= 6) return;

    const pt = this.localCoords(e);
    const snap = this.callbacks.getSnapshot();
    if (snap.isPickMode) {
      const { cx, cy, radius } = this.sphereLayout(snap.sidebarOpen, snap.chronicleOpen);
      const geo = screenToLatLon(pt.x, pt.y, cx, cy, radius, this.rotLon, this.rotLat);
      if (geo) {
        this.callbacks.onPickGeo({ lat: geo.lat, lon: geo.lon, clientX: e.clientX, clientY: e.clientY });
      }
      return;
    }

    const hit = this.findPinAt(pt.x, pt.y);
    if (hit) {
      this.callbacks.onSelectPin(hit.pin);
    } else if (snap.activePinId) {
      this.callbacks.onClearSelection?.();
    }
  };

  private readonly onWheel = (e: WheelEvent): void => {
    if (this.paused) return;
    e.preventDefault();
    const factor = e.deltaY > 0 ? 0.92 : 1.08;
    const constraints = this.callbacks.getSnapshot().cameraConstraints;
    this.targetZoom = this.clampZoom(this.targetZoom * factor, constraints);
  };

  private findPinAt(x: number, y: number): ProjectedGlobePin | null {
    for (let i = this.projectedPins.length - 1; i >= 0; i--) {
      const p = this.projectedPins[i];
      if (Math.hypot(p.x - x, p.y - y) <= p.radius || Math.hypot(p.baseX - x, p.baseY - y) <= 12) {
        return p;
      }
    }
    return null;
  }

  private drawCurrentFrame(now: number): void {
    if (!this.ctx) return;
    const snap = this.callbacks.getSnapshot();
    const { cx, cy, radius } = this.sphereLayout(snap.sidebarOpen, snap.chronicleOpen);
    this.projectedPins = this.renderer.draw(this.ctx, {
      width: this.width,
      height: this.height,
      dpr: this.dpr,
      cx,
      cy,
      radius,
      rotLon: this.rotLon,
      rotLat: this.rotLat,
      now,
      theme: snap.theme,
      showClouds: snap.showClouds,
      showGraticule: snap.showGraticule,
      showCountries: snap.showCountries,
      pins: snap.pins,
      arcs: snap.arcs,
      activePinId: snap.activePinId,
      hoveredPinId: this.hoveredId,
      hoveredCountryId: this.hoveredCountryId,
      activeCountryId: snap.activeCountryId,
      noteCountryIds: snap.noteCountryIds,
      suppressActiveLabel: Boolean(this.callbacks.onActivePinPosition),
      pickHover: this.pickHover,
    });

    if (this.callbacks.onActivePinPosition) {
      const active = snap.activePinId
        ? this.projectedPins.find((p) => p.pin.id === snap.activePinId) ?? null
        : null;
      this.callbacks.onActivePinPosition(
        active
          ? {
              x: active.steadyX,
              y: active.steadyY,
              baseX: active.baseX,
              baseY: active.baseY,
              stageWidth: this.width,
              stageHeight: this.height,
            }
          : null,
      );
    }
  }

  private readonly renderLoop = (now: number): void => {
    if (this.paused) return;
    const snap = this.callbacks.getSnapshot();
    this.updatePhysics(snap);
    this.drawCurrentFrame(now);
    this.emitCameraGeoIfChanged();
    this.rafId = requestAnimationFrame(this.renderLoop);
  };

  private emitCameraGeoIfChanged(): void {
    if (this.callbacks.onZoomChange) {
      const roundedZoom = Math.round(this.zoom * 100) / 100;
      if (roundedZoom !== this.lastReportedZoom) {
        this.lastReportedZoom = roundedZoom;
        this.callbacks.onZoomChange(roundedZoom);
      }
    }
    if (!this.callbacks.onCameraGeo) return;
    const lat = Math.round(((this.rotLat * 180) / Math.PI) * 10) / 10;
    let rawLon = (-this.rotLon * 180) / Math.PI;
    rawLon = ((((rawLon + 180) % 360) + 360) % 360) - 180;
    const lon = Math.round(rawLon * 10) / 10;
    const key = `${lat}:${lon}`;
    if (key === this.lastReportedCamKey) return;
    this.lastReportedCamKey = key;
    this.callbacks.onCameraGeo({ lat, lon });
  }

  private updatePhysics(snap: GlobeViewportSnapshot): void {
    this.zoom += (this.targetZoom - this.zoom) * 0.12;
    const constraints = snap.cameraConstraints;
    const allowSpin =
      constraints?.allowFreeSpin !== undefined
        ? constraints.allowFreeSpin
        : constraints?.mode !== 'locked-region';
    if (this.flyActive) {
      const dLon = shortestAngleDelta(this.targetLon, this.rotLon);
      const dLat = this.targetLat - this.rotLat;
      this.rotLon += dLon * 0.1;
      this.rotLat += dLat * 0.1;
      this.enforceRegionLock(constraints);
      if (Math.abs(dLon) < 0.002 && Math.abs(dLat) < 0.002) this.flyActive = false;
      return;
    }
    if (!this.isDragging) {
      this.rotLon += this.velLon;
      this.rotLat = clampNum(this.rotLat + this.velLat, -Math.PI / 2.15, Math.PI / 2.15);
      this.velLon *= 0.93;
      this.velLat *= 0.93;
      if (allowSpin && snap.autoRotate && !snap.activePinId && !snap.isPickMode) {
        this.rotLon += 0.0018;
      }
      this.enforceRegionLock(constraints);
    }
  }
}
