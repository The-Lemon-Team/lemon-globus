import { ChangeDetectionStrategy, Component, computed, input, output, signal } from '@angular/core';
import { GlobusPin, GlobusUnplacedItem, formatGeoCoords } from '@lemon/globus-contracts';

@Component({
  selector: 'lemon-globus-sidebar',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './globus-sidebar.component.html',
})
export class GlobusSidebarComponent {
  readonly pins = input.required<readonly GlobusPin[]>();
  readonly unplacedItems = input<readonly GlobusUnplacedItem[]>([]);
  readonly showUnplacedTab = input(true);
  readonly sidebarTitle = input('Заметки на Земле');
  readonly activePinId = input<string | null>(null);
  readonly assigningItemId = input<string | null>(null);
  readonly canPost = input(false);
  readonly isDark = input(false);

  readonly selectPin = output<GlobusPin>();
  readonly startAssign = output<GlobusUnplacedItem>();
  readonly cancelAssign = output<void>();
  readonly startCreateOnGlobe = output<void>();
  readonly closeSidebar = output<void>();

  readonly tab = signal<'placed' | 'unplaced'>('placed');
  readonly query = signal('');
  readonly failedIconIds = signal<ReadonlySet<string>>(new Set());

  readonly effectiveTab = computed(() =>
    this.showUnplacedTab() ? this.tab() : 'placed',
  );

  onPinIconError(pinId: string): void {
    const next = new Set(this.failedIconIds());
    next.add(pinId);
    this.failedIconIds.set(next);
  }

  readonly filteredPins = computed(() => {
    const q = this.query().trim().toLowerCase();
    const list = this.pins();
    if (!q) return list;
    return list.filter(
      (p) =>
        p.title.toLowerCase().includes(q) ||
        p.placeLabel.toLowerCase().includes(q) ||
        (p.country || '').toLowerCase().includes(q) ||
        p.actorName.toLowerCase().includes(q) ||
        p.snippet.toLowerCase().includes(q) ||
        p.tags.some((t) => t.toLowerCase().includes(q)),
    );
  });

  readonly filteredUnplaced = computed(() => {
    const q = this.query().trim().toLowerCase();
    const list = this.unplacedItems();
    if (!q) return list.slice(0, 60);
    return list
      .filter(
        (n) =>
          n.title.toLowerCase().includes(q) ||
          (n.snippet || '').toLowerCase().includes(q) ||
          n.actorName.toLowerCase().includes(q),
      )
      .slice(0, 60);
  });

  coordsLabel(pin: GlobusPin): string {
    return formatGeoCoords({ lat: pin.lat, lon: pin.lon });
  }
}
