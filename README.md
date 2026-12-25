# Lemon Globus (`@lemon/globus-*`)

Общее frontend-ядро 3D-глобуса и 2.5D акварельных локальных карт для экосистемы **LemonStack** (без бэкенда и API).

## Пакеты

| Пакет | Назначение |
| :--- | :--- |
| `@lemon/globus-contracts` | Чистые TypeScript-интерфейсы (`GlobusPin`, `GlobusDataset`, `GlobusCameraConstraints`, `GlobusGeoPoint`, `LocalMapBuilding`, `GlobusWeatherSnapshot`) и geo-хелперы (0 зависимостей). |
| `@lemon/globus-core` | Canvas2D-движок 3D-глобуса (с поддержкой `locked-region` камеры и круглых фото-пинов), хроника, темы и 2.5D Snap Map × Watercolor примитивы + погодные FX. |
| `@lemon/globus-angular` | Standalone Angular 18 компоненты (`<lemon-globus-view>`, `<lemon-geo-picker>`, `<lemon-globus-sidebar>`, `<lemon-globus-chronicle-bar>`, `<lemon-globus-pin-detail>`) + `styles/globus.css`. |
| `playground/` | Автономная dev-песочница на порту `5010`. |

## Потребители
- `lemon-boards` — адаптер заметок доски (`BoardNoteView ↔ GlobusPin`).
- `alekseevskaya-city` — фиксированная местность на глобусе + 2.5D станица + архетипы и слои жителей.
- `2026-globus-overview` — статичный обзор 2026 года на глобусе из чистого JSON (`GlobusDataset`).

## Команды
```bash
npm run playground:install
npm run build
npm run playground:start   # http://localhost:5010
```
