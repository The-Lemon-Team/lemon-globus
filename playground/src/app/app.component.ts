import { ChangeDetectionStrategy, Component, computed, signal } from '@angular/core';
import { GlobusCameraConstraints, GlobusDataset } from '@lemon/globus-contracts';
import { datasetToGlobusPins } from '@lemon/globus-core';
import { GlobusViewComponent } from '@lemon/globus-angular';

const SAMPLE_DATASET: GlobusDataset = {
  version: '1.0',
  id: 'lemon-globus-playground',
  title: 'Lemon Globus Playground',
  year: 2026,
  defaultTheme: 'realistic',
  defaultArcsMode: 'route',
  entries: [
    {
      id: 'pg-alexeyevskaya',
      lat: 50.2906,
      lon: 42.1847,
      placeLabel: 'Ст. Алексеевская',
      country: 'Россия',
      title: 'Станица Алексеевская · р. Бузулук и оз. Цаплино',
      snippet: 'Точка притяжения локальной 2.5D-карты и архетипов станицы.',
      emoji: '🏡',
      category: 'Локация',
      color: '#16a34a',
      accentBg: '#dcfce7',
      actorName: 'Lemon Globus',
      dateKey: '2026-06-14',
      tags: ['алексеевская', 'карта'],
      linkedIds: ['pg-moscow', 'pg-spb'],
    },
    {
      id: 'pg-moscow',
      lat: 55.7558,
      lon: 37.6173,
      placeLabel: 'Москва',
      country: 'Россия',
      title: 'Запуск Lemon Globus Core',
      snippet: 'Выделение общего frontend-ядра глобуса для экосистемы LemonStack.',
      emoji: '🌍',
      category: 'Релиз',
      color: '#0ea5e9',
      accentBg: '#e0f2fe',
      actorName: 'Lemon Team',
      dateKey: '2026-03-10',
      tags: ['globus', 'release'],
      linkedIds: ['pg-alexeyevskaya'],
    },
    {
      id: 'pg-spb',
      lat: 59.9343,
      lon: 30.3351,
      placeLabel: 'Санкт-Петербург',
      country: 'Россия',
      title: 'Контуры города и белые ночи',
      snippet: 'Эксперименты с Canvas2D и A/B рендерингом городских слоёв.',
      emoji: '⚓',
      category: 'R&D',
      color: '#6366f1',
      accentBg: '#e0e7ff',
      actorName: 'Алиса',
      dateKey: '2026-09-21',
      tags: ['спб', 'rnd'],
      linkedIds: ['pg-tokyo'],
    },
    {
      id: 'pg-tokyo',
      lat: 35.6762,
      lon: 139.6503,
      placeLabel: 'Токио',
      country: 'Япония',
      title: 'Осенний маршрут хроники 2026',
      snippet: 'Проверка дуг, хронологического скраббера и фото-пинов.',
      emoji: '🗼',
      category: 'Хроника',
      color: '#ec4899',
      accentBg: '#fce7f3',
      actorName: 'Анси',
      dateKey: '2026-11-05',
      tags: ['2026', 'хроника'],
      linkedIds: ['pg-spb'],
    },
  ],
};

@Component({
  selector: 'app-root',
  standalone: true,
  imports: [GlobusViewComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './app.component.html',
})
export class AppComponent {
  readonly pins = datasetToGlobusPins(SAMPLE_DATASET);
  readonly lockedMode = signal(false);

  readonly cameraConstraints = computed<GlobusCameraConstraints | null>(() =>
    this.lockedMode()
      ? {
          mode: 'locked-region',
          lockCenter: { lat: 50.2906, lon: 42.1847 },
          maxAngularOffsetDeg: 6,
          allowFreeSpin: false,
          minZoom: 1.05,
          maxZoom: 3.2,
          initialZoom: 1.85,
        }
      : null,
  );
}
