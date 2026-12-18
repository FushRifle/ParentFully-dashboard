import type { PostHogEvent, PostHogRow } from '../platformanalytics/posthog-table';
import { eventProperties } from '../platformanalytics/event-fields';

export function count(value: unknown): number {
   const n = typeof value === 'string' ? Number(value) : value;
   return typeof n === 'number' && Number.isFinite(n) && n >= 0 ? n : 0;
}

// PostHog returns newest first. Keep the latest event from each session,
// preserving its position in the 20-row pages used by the event detail route.
export function recentSessions(events: PostHogEvent[]): PostHogRow[] {
   const seen = new Set<string>();
   const rows: PostHogRow[] = [];
   for (const [position, event] of events.entries()) {
      const properties = eventProperties(event.properties);
      const id = properties.$session_id ?? properties.session_id;
      if (typeof id !== 'string' || !id.trim() || seen.has(id)) continue;
      seen.add(id);
      rows.push({ row: { ...event, properties }, page: Math.floor(position / 20) + 1, index: position % 20 });
      if (rows.length === 7) break;
   }
   return rows;
}
