import {
  GlobusArc,
  GlobusArcsMode,
  GlobusChronicleMonth,
  GlobusDataset,
  GlobusDatasetEntry,
  GlobusPin,
  formatGeoCoords,
} from '@lemon/globus-contracts';
import { findCountryAt } from './globe-countries-data';

const RU_MONTHS_SHORT = ['Янв', 'Фев', 'Мар', 'Апр', 'Май', 'Июн', 'Июл', 'Авг', 'Сен', 'Окт', 'Ноя', 'Дек'] as const;

export function formatShortDateRu(dateKey: string | null): { label: string; monthIndex: number | null } {
  if (!dateKey) return { label: '', monthIndex: null };
  const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(dateKey);
  if (!m) return { label: dateKey, monthIndex: null };
  const monthIdx = Math.max(0, Math.min(11, Number(m[2]) - 1));
  const day = Number(m[3]);
  return { label: `${day} ${RU_MONTHS_SHORT[monthIdx]}`, monthIndex: monthIdx };
}

export function parseOccurredMs(dateKey?: string | null, time?: string | null, occurredAt?: string | null): number | null {
  const timePart = time ? time.slice(0, 5) : '00:00';
  const raw = occurredAt || (dateKey ? `${dateKey}T${timePart}:00Z` : '');
  const parsed = raw ? Date.parse(raw) : NaN;
  return Number.isFinite(parsed) ? parsed : null;
}

/** Converts a pure JSON `GlobusDatasetEntry` into a renderable `GlobusPin`. */
export function datasetEntryToGlobusPin(entry: GlobusDatasetEntry): GlobusPin<GlobusDatasetEntry> {
  const detectedCountry = entry.country?.trim() || findCountryAt(entry.lat, entry.lon, true)?.name || null;
  const placeLabel = entry.placeLabel?.trim() || detectedCountry || formatGeoCoords(entry);
  const dateKey = entry.dateKey?.trim() || null;
  const timePart = entry.time ? entry.time.slice(0, 5) : null;
  const dateLabel = dateKey ? `${dateKey}${timePart ? ` · ${timePart}` : ''}` : '';
  const { label: shortDateLabel, monthIndex } = formatShortDateRu(dateKey);
  const sortKey = dateKey ? `${dateKey}T${timePart || '00:00'}` : entry.id;
  const occurredMs = parseOccurredMs(dateKey, timePart);
  const imageUrl = entry.imageUrl?.trim() || null;
  const pinIconUrl = entry.pinIconUrl?.trim() || imageUrl;

  return {
    id: entry.id,
    lat: entry.lat,
    lon: entry.lon,
    placeLabel,
    country: detectedCountry,
    title: entry.title,
    snippet: (entry.snippet || '').replace(/\s+/g, ' ').trim().slice(0, 220),
    emoji: entry.emoji || '📍',
    category: entry.category || 'Событие',
    color: entry.color || '#0ea5e9',
    accentBg: entry.accentBg || '#e0f2fe',
    imageUrl,
    pinIconUrl,
    occurredMs,
    actorName: entry.actorName || 'Хроника',
    dateKey,
    sortKey,
    shortDateLabel,
    monthIndex,
    dateLabel,
    tags: entry.tags ?? [],
    linkedIds: entry.linkedIds ?? [],
    editable: false,
    data: entry,
  };
}

export function datasetToGlobusPins(dataset: GlobusDataset): GlobusPin<GlobusDatasetEntry>[] {
  return dataset.entries.map(datasetEntryToGlobusPin);
}

export function sortPinsChronologically<TData>(pins: readonly GlobusPin<TData>[]): GlobusPin<TData>[] {
  return [...pins].sort((a, b) => a.sortKey.localeCompare(b.sortKey) || a.id.localeCompare(b.id));
}

export function buildChronicleMonths<TData>(chronologicalPins: readonly GlobusPin<TData>[]): GlobusChronicleMonth[] {
  const buckets: GlobusChronicleMonth[] = RU_MONTHS_SHORT.map((shortLabel, index) => ({
    index,
    shortLabel,
    count: 0,
    firstPinIndex: -1,
  }));
  for (let i = 0; i < chronologicalPins.length; i++) {
    const m = chronologicalPins[i].monthIndex;
    if (m === null || m < 0 || m > 11) continue;
    buckets[m].count++;
    if (buckets[m].firstPinIndex === -1) buckets[m].firstPinIndex = i;
  }
  return buckets;
}

export function buildGlobeArcs<TData>(
  pins: readonly GlobusPin<TData>[],
  mode: GlobusArcsMode,
  activePinId: string | null = null,
): GlobusArc<TData>[] {
  if (mode === 'off' || pins.length < 2) return [];
  if (mode === 'route') {
    const ordered = sortPinsChronologically(pins);
    let startIdx = 0;
    let endIdx = ordered.length - 1;
    if (ordered.length > 18) {
      const focusIdx = activePinId ? ordered.findIndex((p) => p.id === activePinId) : ordered.length - 1;
      const anchor = focusIdx >= 0 ? focusIdx : ordered.length - 1;
      startIdx = Math.max(0, anchor - 10);
      endIdx = Math.min(ordered.length - 1, anchor);
    }
    const span = Math.max(1, endIdx - startIdx);
    const arcs: GlobusArc<TData>[] = [];
    for (let i = startIdx; i < endIdx; i++) {
      const progress = (i - startIdx + 1) / span;
      arcs.push({
        id: `route:${ordered[i].id}->${ordered[i + 1].id}`,
        from: ordered[i],
        to: ordered[i + 1],
        color: ordered[i + 1].color,
        dashed: true,
        weight: 0.25 + progress * 0.75,
      });
    }
    return arcs;
  }

  const byId = new Map(pins.map((p) => [p.id, p]));
  const seen = new Set<string>();
  const arcs: GlobusArc<TData>[] = [];
  for (const pin of pins) {
    for (const targetId of pin.linkedIds) {
      const target = byId.get(targetId);
      if (!target || target.id === pin.id) continue;
      const key = pin.id < target.id ? `${pin.id}_${target.id}` : `${target.id}_${pin.id}`;
      if (seen.has(key)) continue;
      seen.add(key);
      arcs.push({ id: key, from: pin, to: target, color: pin.color, dashed: false, weight: 1 });
    }
  }
  return arcs;
}
