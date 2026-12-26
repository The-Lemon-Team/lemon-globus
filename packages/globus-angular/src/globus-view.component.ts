import {
  AfterViewInit,
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  ElementRef,
  NgZone,
  computed,
  effect,
  inject,
  input,
  output,
  signal,
  viewChild,
} from '@angular/core';
import {
  GlobusArcsMode,
  GlobusAssignGeoEvent,
  GlobusCameraConstraints,
  GlobusCreateAtGeoEvent,
  GlobusGeoPoint,
  GlobusPin,
  GlobusThemeId,
  GlobusUnplacedItem,
  formatGeoCoords,
} from '@lemon/globus-contracts';
import {
  CartoonCountry,
  GLOBE_THEMES,
  GLOBE_THEME_LIST,
  GlobeViewportController,
  buildChronicleMonths,
  buildGlobeArcs,
  findCountryAt,
  positionPinPopupElement,
  sortPinsChronologically,
} from '@lemon/globus-core';
import { GlobusChronicleBarComponent } from './globus-chronicle-bar.component';
import { GlobusChronicleStore } from './globus-chronicle.store';
import { GlobusPinDetailComponent } from './globus-pin-detail.component';
import { GlobusSidebarComponent } from './globus-sidebar.component';

interface HoverTooltip {
  pin: GlobusPin;
  x: number;
  y: number;
}

interface CountryHoverTooltip {
  country: CartoonCountry;
  notesCount: number;
  x: number;
  y: number;
}

@Component({
  selector: 'lemon-globus-view',
  standalone: true,
  imports: [GlobusSidebarComponent, GlobusPinDetailComponent, GlobusChronicleBarComponent],
  providers: [GlobusChronicleStore],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './globus-view.component.html',
  styleUrl: './globus-view.component.css',
  host: {
    '(document:keydown.escape)': 'onEscape($event)',
  },
})
export class GlobusViewComponent implements AfterViewInit {
  private readonly canvasRef = viewChild.required<ElementRef<HTMLCanvasElement>>('globeCanvas');
  private readonly pinPopupRef = viewChild<ElementRef<HTMLElement>>('pinPopup');
  private readonly hostRef = inject<ElementRef<HTMLElement>>(ElementRef);
  private readonly ngZone = inject(NgZone);
  private readonly destroyRef = inject(DestroyRef);
  readonly chronicle = inject(GlobusChronicleStore);

  private viewport: GlobeViewportController | null = null;
  private userPickedTheme = false;

  readonly pins = input.required<readonly GlobusPin[]>();
  readonly unplacedItems = input<readonly GlobusUnplacedItem[]>([]);
  readonly badgeText = input('🌍 Глобус');
  readonly sidebarTitle = input('Заметки на Земле');
  readonly isDarkMode = input(false);
  readonly canPost = input(false);
  readonly showUnplacedTab = input(true);
  readonly showInspectAction = input(true);
  readonly showToolbar = input(true);
  readonly initialTheme = input<GlobusThemeId | null>(null);
  readonly initialArcsMode = input<GlobusArcsMode>('links');
  readonly initialSidebarOpen = input(true);
  readonly initialChronicleOpen = input(false);
  readonly cameraConstraints = input<GlobusCameraConstraints | null>(null);
  readonly paused = input(false);

  readonly createAtGeo = output<GlobusCreateAtGeoEvent>();
  readonly assignGeo = output<GlobusAssignGeoEvent>();
  readonly inspectPin = output<GlobusPin>();
  readonly editPin = output<GlobusPin>();
  readonly selectPinChange = output<GlobusPin | null>();
  readonly themeChange = output<GlobusThemeId>();
  readonly cameraGeoChange = output<{ lat: number; lon: number }>();
  readonly zoomChange = output<number>();

  readonly themes = GLOBE_THEME_LIST;
  readonly themeId = signal<GlobusThemeId>('realistic');
  readonly showClouds = signal(true);
  readonly showGraticule = signal(true);
  readonly showCountries = signal(true);
  readonly autoRotate = signal(false);
  readonly arcsMode = signal<GlobusArcsMode>('links');
  readonly sidebarOpen = signal(true);
  readonly activePinId = signal<string | null>(null);
  readonly hoveredTooltip = signal<HoverTooltip | null>(null);
  readonly hoveredCountry = signal<CountryHoverTooltip | null>(null);
  readonly cameraGeoLabel = signal('55.76°N, 37.62°E');
  readonly dropCreateMode = signal(false);
  readonly assigningItem = signal<{ id: string; title: string; geo?: GlobusGeoPoint | null; data?: unknown } | null>(null);

  readonly isLockedRegion = computed(() => this.cameraConstraints()?.mode === 'locked-region');
  readonly activeTheme = computed(() => GLOBE_THEMES[this.themeId()]);
  readonly isPickMode = computed(() => this.dropCreateMode() || this.assigningItem() !== null);
  readonly chroniclePins = computed(() => sortPinsChronologically(this.pins()));
  readonly chronicleMonths = computed(() => buildChronicleMonths(this.chroniclePins()));

  readonly visiblePins = computed<readonly GlobusPin[]>(() => {
    const all = this.pins();
    if (!this.chronicle.open() || !this.chronicle.progressive()) return all;
    const ordered = this.chroniclePins();
    const limit = Math.max(0, Math.min(ordered.length - 1, this.chronicle.index()));
    const allowed = new Set(ordered.slice(0, limit + 1).map((p) => p.id));
    return all.filter((p) => allowed.has(p.id));
  });

  readonly arcs = computed(() => buildGlobeArcs(this.visiblePins(), this.arcsMode(), this.activePinId()));

  readonly selectedPin = computed(() => {
    const id = this.activePinId();
    return id ? this.visiblePins().find((p) => p.id === id) ?? null : null;
  });

  readonly activeCountryId = computed(() => {
    const pin = this.selectedPin();
    return pin ? findCountryAt(pin.lat, pin.lon, false)?.id ?? null : null;
  });

  readonly countryCounts = computed(() => {
    const map = new Map<string, number>();
    for (const pin of this.visiblePins()) {
      const country = findCountryAt(pin.lat, pin.lon, false);
      if (country) map.set(country.id, (map.get(country.id) ?? 0) + 1);
    }
    return map;
  });

  readonly noteCountryIds = computed<ReadonlySet<string>>(() => new Set(this.countryCounts().keys()));

  constructor() {
    this.chronicle.bind(
      () => this.chroniclePins(),
      (pin) => {
        this.activePinId.set(pin.id);
        this.selectPinChange.emit(pin);
        this.viewport?.flyTo(pin.lat, pin.lon);
      },
    );

    effect(
      () => {
        const initTheme = this.initialTheme();
        const dark = this.isDarkMode();
        if (!this.userPickedTheme) {
          const resolved = initTheme ?? (dark ? 'night' : 'realistic');
          this.themeId.set(resolved);
          this.themeChange.emit(resolved);
        }
      },
      { allowSignalWrites: true },
    );

    effect(
      () => {
        this.arcsMode.set(this.initialArcsMode());
      },
      { allowSignalWrites: true },
    );

    effect(
      () => {
        this.sidebarOpen.set(this.initialSidebarOpen());
      },
      { allowSignalWrites: true },
    );

    effect(() => {
      const p = this.paused();
      this.viewport?.setPaused(p);
    });
  }

  ngAfterViewInit(): void {
    const controller = new GlobeViewportController(
      this.hostRef.nativeElement,
      this.canvasRef().nativeElement,
      {
        getSnapshot: () => ({
          theme: this.activeTheme(),
          showClouds: this.showClouds(),
          showGraticule: this.showGraticule(),
          showCountries: this.showCountries(),
          autoRotate: this.autoRotate(),
          sidebarOpen: this.sidebarOpen(),
          chronicleOpen: this.chronicle.open() && this.chroniclePins().length >= 2,
          isPickMode: this.isPickMode(),
          pins: this.visiblePins(),
          arcs: this.arcs(),
          activePinId: this.activePinId(),
          activeCountryId: this.activeCountryId(),
          noteCountryIds: this.noteCountryIds(),
          cameraConstraints: this.cameraConstraints(),
        }),
        onHoverPin: (tip) => this.ngZone.run(() => this.hoveredTooltip.set(tip)),
        onHoverCountry: (tip) =>
          this.ngZone.run(() =>
            this.hoveredCountry.set(
              tip
                ? {
                    country: tip.country,
                    notesCount: this.countryCounts().get(tip.country.id) ?? 0,
                    x: tip.x,
                    y: tip.y,
                  }
                : null,
            ),
          ),
        onSelectPin: (pin) => this.ngZone.run(() => this.selectPin(pin)),
        onClearSelection: () =>
          this.ngZone.run(() => {
            this.activePinId.set(null);
            this.selectPinChange.emit(null);
          }),
        onActivePinPosition: (pos) => this.positionPopup(pos),
        onPickGeo: (payload) => this.ngZone.run(() => this.commitGlobePick(payload)),
        onCameraGeo: (geo) =>
          this.ngZone.run(() => {
            this.cameraGeoLabel.set(formatGeoCoords(geo));
            this.cameraGeoChange.emit(geo);
          }),
        onZoomChange: (zoom) => this.ngZone.run(() => this.zoomChange.emit(zoom)),
      },
    );
    this.viewport = controller;
    this.ngZone.runOutsideAngular(() => {
      controller.start();
      if (this.paused()) controller.setPaused(true);
    });
    const constraints = this.cameraConstraints();
    if (constraints?.mode === 'locked-region' && constraints.lockCenter) {
      controller.flyTo(constraints.lockCenter.lat, constraints.lockCenter.lon, constraints.initialZoom);
    } else {
      const initial = this.selectedPin() ?? this.pins()[0] ?? null;
      if (initial) controller.flyTo(initial.lat, initial.lon);
    }
    if (this.initialChronicleOpen() && this.chroniclePins().length >= 2) {
      this.chronicle.setOpen(true, true);
    }
    this.destroyRef.onDestroy(() => {
      controller.destroy();
      this.viewport = null;
    });
  }

  setTheme(id: GlobusThemeId): void {
    this.userPickedTheme = true;
    this.themeId.set(id);
    this.themeChange.emit(id);
  }

  zoomBy(factor: number): void {
    if (!this.viewport) return;
    this.viewport.setZoom(this.viewport.getZoom() * factor);
  }

  onInspectPinClick(pin: GlobusPin): void {
    this.hoveredTooltip.set(null);
    this.hoveredCountry.set(null);
    this.inspectPin.emit(pin);
  }

  positionPopup(pos: Parameters<typeof positionPinPopupElement>[2]): void {
    positionPinPopupElement(
      this.pinPopupRef()?.nativeElement,
      this.hostRef.nativeElement,
      pos,
      this.sidebarOpen(),
      this.chronicle.open() && this.chroniclePins().length >= 2,
    );
  }

  cycleArcsMode(): void {
    const order: GlobusArcsMode[] = ['links', 'route', 'off'];
    this.arcsMode.set(order[(order.indexOf(this.arcsMode()) + 1) % order.length]);
  }

  toggleChronicle(): void {
    if (this.chronicle.toggleOpen()) this.arcsMode.set('route');
  }

  toggleChroniclePlay(): void {
    if (this.chronicle.togglePlay()) this.autoRotate.set(false);
  }

  toggleDropCreate(): void {
    this.assigningItem.set(null);
    this.dropCreateMode.update((v) => !v);
    this.viewport?.clearPickHover();
  }

  startAssigningUnplaced(item: GlobusUnplacedItem): void {
    this.dropCreateMode.set(false);
    this.assigningItem.set({ id: item.id, title: item.title, geo: null, data: item.data });
    this.autoRotate.set(false);
  }

  startRelocatingPin(pin: GlobusPin): void {
    this.dropCreateMode.set(false);
    this.assigningItem.set({
      id: pin.id,
      title: pin.title,
      geo: { lat: pin.lat, lon: pin.lon, label: pin.placeLabel, country: pin.country },
      data: pin.data,
    });
    this.autoRotate.set(false);
  }

  cancelPickMode(): void {
    this.dropCreateMode.set(false);
    this.assigningItem.set(null);
    this.viewport?.clearPickHover();
  }

  selectPin(pin: GlobusPin, closeDrawerOnMobile = false): void {
    this.chronicle.stop();
    this.activePinId.set(pin.id);
    this.selectPinChange.emit(pin);
    this.chronicle.syncIndexById(pin.id);
    if (closeDrawerOnMobile && typeof window !== 'undefined' && window.innerWidth < 900) {
      this.sidebarOpen.set(false);
    }
    this.viewport?.flyTo(pin.lat, pin.lon);
  }

  flyToGeo(lat: number, lon: number, pinId?: string, zoomTarget?: number): void {
    if (pinId) {
      this.activePinId.set(pinId);
      this.chronicle.syncIndexById(pinId);
    }
    this.viewport?.flyTo(lat, lon, zoomTarget);
  }

  setZoom(zoomTarget: number): void {
    this.viewport?.setZoom(zoomTarget);
  }

  stepPin(delta: number): void {
    if (this.chronicle.open() && this.chroniclePins().length > 0) {
      this.chronicle.step(delta);
      return;
    }
    const list = this.pins();
    if (!list.length) return;
    const idx = list.findIndex((p) => p.id === this.activePinId());
    this.selectPin(list[(idx + delta + list.length) % list.length]);
  }

  resetView(): void {
    this.chronicle.stop();
    this.activePinId.set(null);
    this.selectPinChange.emit(null);
    this.cancelPickMode();
    this.viewport?.resetCamera();
    if (!this.isLockedRegion()) {
      this.autoRotate.set(true);
    }
  }

  onEscape(event?: Event): void {
    if (event?.defaultPrevented) return;
    if (this.isPickMode()) {
      this.cancelPickMode();
    } else if (this.activePinId()) {
      this.activePinId.set(null);
      this.selectPinChange.emit(null);
    }
  }

  clearPinGeo(pin: GlobusPin): void {
    if (this.activePinId() === pin.id) {
      this.activePinId.set(null);
      this.selectPinChange.emit(null);
    }
    this.assignGeo.emit({ itemId: pin.id, data: pin.data, geo: null });
  }

  commitGlobePick(payload: { lat: number; lon: number; clientX: number; clientY: number }): void {
    const target = this.assigningItem();
    const detected = findCountryAt(payload.lat, payload.lon, false);
    const prev = target?.geo ?? null;
    const sameCountry = Boolean(prev?.country && detected?.name && prev.country === detected.name);
    const prevWasCoords = Boolean(prev?.label && /^-?\d+(?:\.\d+)?°/.test(prev.label.trim()));
    const keepCustomLabel = Boolean(prev?.label && !prevWasCoords && prev.label !== prev.country && sameCountry);
    const geo: GlobusGeoPoint = {
      lat: payload.lat,
      lon: payload.lon,
      label: keepCustomLabel
        ? prev!.label
        : (detected?.name ?? formatGeoCoords({ lat: payload.lat, lon: payload.lon })),
      country: detected?.name ?? null,
    };
    this.cancelPickMode();
    if (target) {
      this.assignGeo.emit({ itemId: target.id, data: target.data, geo });
      this.activePinId.set(target.id);
      this.viewport?.flyTo(geo.lat, geo.lon);
    } else {
      this.createAtGeo.emit({ geo, clientX: payload.clientX, clientY: payload.clientY });
    }
  }
}
