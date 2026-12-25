import { ChangeDetectionStrategy, Component, computed, input, output } from '@angular/core';
import { GlobusChronicleMonth, GlobusPin } from '@lemon/globus-contracts';
import { ChronicleSpeed } from './globus-chronicle.store';

@Component({
  selector: 'lemon-globus-chronicle-bar',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './globus-chronicle-bar.component.html',
})
export class GlobusChronicleBarComponent {
  readonly pins = input.required<readonly GlobusPin[]>();
  readonly months = input.required<readonly GlobusChronicleMonth[]>();
  readonly currentIndex = input(0);
  readonly playing = input(false);
  readonly progressive = input(false);
  readonly speed = input<ChronicleSpeed>(1);
  readonly isDark = input(false);

  readonly seek = output<number>();
  readonly step = output<number>();
  readonly togglePlay = output<void>();
  readonly cycleSpeed = output<void>();
  readonly toggleProgressive = output<void>();
  readonly closed = output<void>();

  readonly maxIndex = computed(() => Math.max(0, this.pins().length - 1));

  readonly activePin = computed(() => {
    const list = this.pins();
    if (!list.length) return null;
    return list[Math.max(0, Math.min(list.length - 1, this.currentIndex()))] ?? null;
  });

  readonly yearLabel = computed(() => {
    const pin = this.activePin();
    const match = pin?.dateKey?.match(/^(\d{4})/);
    return match ? match[1] : '2026';
  });

  readonly activeMonthIndex = computed(() => this.activePin()?.monthIndex ?? -1);

  onRangeInput(event: Event): void {
    const val = Number((event.target as HTMLInputElement).value);
    if (Number.isFinite(val)) this.seek.emit(val);
  }

  jumpToMonth(bucket: GlobusChronicleMonth): void {
    if (bucket.firstPinIndex >= 0) this.seek.emit(bucket.firstPinIndex);
  }
}
