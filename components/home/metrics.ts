import { accountIdForEvent, eventProperties } from '../platformanalytics/event-fields';

export function count(value: unknown): number {
   const n = typeof value === 'string' ? Number(value) : value;
   return typeof n === 'number' && Number.isFinite(n) && n >= 0 ? n : 0;
}

type Event = { timestamp?: string; properties?: unknown; distinct_id?: string | number };
type Session = {
   id: string;
   accountId?: number;
   user_name?: string;
   user_email?: string;
   platform?: string;
   device_model?: string;
   app_version?: string;
   last_screen?: string;
   opened_at: string;
   duration_seconds: number | null;
};

function text(...values: unknown[]) {
   return values.find((v): v is string => typeof v === 'string' && !!v.trim());
}

// The integration returns events, not completed sessions. Measure only the observed span.
export function recentSessions(events: Event[]) {
   const sessions = new Map<string, Session>();
   const latest = new Map<string, number>();
   const sorted = events
      .map((event) => ({ event, time: Date.parse(event.timestamp ?? '') }))
      .filter((row) => Number.isFinite(row.time))
      .sort((a, b) => b.time - a.time);
   for (const { event, time } of sorted) {
      const p = eventProperties(event.properties);
      const id = text(p.$session_id, p.session_id);
      if (!id || (!sessions.has(id) && sessions.size >= 7)) continue;
      const end = latest.get(id) ?? time;
      latest.set(id, end);
      const session: Session = sessions.get(id) ?? { id, opened_at: '', duration_seconds: null };
      session.accountId ??= accountIdForEvent({ ...event, properties: p }) ?? undefined;
      session.user_name ??= text(p.user_name, p.$name, p.$set?.name, p.$set?.$name);
      session.user_email ??= text(p.user_email, p.email, p.$email, p.$set?.email);
      session.platform ??= text(p.$os, p.platform, p.os);
      session.device_model ??= text(p.$device_model, p.device_model, p.$device_type);
      session.app_version ??= text(p.$app_version, p.app_version);
      session.last_screen ??= text(p.$screen_name, p.screen_name, p.last_screen, p.screen, p.$pathname);
      session.opened_at = new Date(time).toISOString();
      if (end > time) session.duration_seconds = Math.round((end - time) / 1000);
      sessions.set(id, session);
   }
   return [...sessions.values()].map((session) => ({
      ...session,
      user_name: session.user_name || (session.accountId ? 'Account #' + session.accountId : undefined),
   }));
}
