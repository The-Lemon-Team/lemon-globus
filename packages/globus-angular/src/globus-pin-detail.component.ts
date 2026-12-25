import { ChangeDetectionStrategy, Component, computed, effect, input, output, signal } from '@angular/core';
import { GlobusPin } from '@lemon/globus-contracts';

@Component({
  selector: 'lemon-globus-pin-detail',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './globus-pin-detail.component.html',
})
export class GlobusPinDetailComponent {
  readonly pin = input.required<GlobusPin>();
  readonly totalPins = input(0);
  readonly canPost = input(false);
  readonly showInspectAction = input(true);
  readonly isDark = input(false);

  readonly prev = output<void>();
  readonly next = output<void>();
  readonly closed = output<void>();
  readonly inspectPin = output<GlobusPin>();
  readonly editPin = output<GlobusPin>();
  readonly relocatePin = output<GlobusPin>();
  readonly removeGeo = output<GlobusPin>();

  readonly imageFailed = signal(false);

  readonly previewImage = computed(() => {
    if (this.imageFailed()) return null;
    return this.pin().imageUrl || null;
  });

  constructor() {
    effect(
      () => {
        this.pin();
        this.imageFailed.set(false);
      },
      { allowSignalWrites: true },
    );
  }
}
