import Link from 'next/link';
import { EventPerson } from './event-person';
import { formatEventName } from './event-fields';

export type PostHogEvent = {
  id?: number;
  distinct_id?: string | number;
  event?: string;
  event_type?: string;
  timestamp?: string;
  event_at?: string;
  properties?: Record<string, unknown>;
  product_id?: string;
  environment?: string;
};

export type PostHogRow = { row: PostHogEvent; index: number; page: number };

export function PostHogTable({
  rows,
  period,
  event = '',
}: {
  rows: PostHogRow[];
  period: string;
  event?: string;
}) {
  return (
    <div className="overflow-auto">
      <table className="w-full text-left text-sm">
        <thead>
          <tr>
            {['Event', 'Person', 'URL / Screen', 'Library', 'Time'].map((label) => (
              <th key={label}>{label}</th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map(({ row, index, page }) => (
            <tr key={`${page}-${row.id ?? index}-${row.timestamp ?? row.event_at}`}>
              <td>
                <Link
                  className="text-primary hover:underline"
                  href={{
                    pathname: '/platformanalytics/event',
                    query: {
                      source: 'posthog',
                      period,
                      page,
                      event,
                      index,
                      expected: row.timestamp ?? row.event_at ?? '',
                      name: row.event ?? row.event_type ?? '',
                    },
                  }}
                >
                  {formatEventName(row.event ?? row.event_type)}
                </Link>
              </td>
              <td>
                <EventPerson event={row} />
              </td>
              <td className="max-w-[220px] break-words">
                {String(
                  row.properties?.$current_url ??
                    row.properties?.$screen_name ??
                    row.properties?.screen_name ??
                    '—',
                )}
              </td>
              <td>{String(row.properties?.$lib ?? row.properties?.library ?? '—')}</td>
              <td>
                {row.timestamp || row.event_at
                  ? new Date((row.timestamp ?? row.event_at)!).toLocaleString()
                  : '—'}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
      {!rows.length && (
        <p className="py-10 text-center text-sm text-muted-foreground">No events match these filters.</p>
      )}
    </div>
  );
}
