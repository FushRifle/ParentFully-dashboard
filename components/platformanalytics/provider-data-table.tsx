import React from 'react';
import { CircleDollarSign, Users, Timer } from 'lucide-react';
import { OverviewCard, OverviewCardGrid } from '@/components/shared/overview-card';

export const chartNames: Record<string, string> = {
   actives: 'Active subscriptions',
   actives_new: 'New subscriptions',
   churn: 'Subscription churn',
   conversion_to_paying: 'Conversion to paying',
   customers_new: 'New customers',
   initial_conversion: 'Initial conversion',
   mrr: 'Monthly recurring revenue',
   revenue: 'Revenue',
   trials: 'Active trials',
   trials_new: 'New trials',
   trial_conversion_rate: 'Trial conversion rate',
};

const titles: Record<string, string> = {
   ...chartNames,
   active_subscriptions: 'Active subscriptions',
   active_trials: 'Active trials',
   num_tx_last_28_days: 'Transactions',
   revenue_last_28_days: 'Revenue',
   new_customers: 'New customers',
   active_users: 'Active users',
   arr: 'Annual recurring revenue',
};

type Fields = Record<string, unknown>;
const fields = (v: unknown): Fields => (v && typeof v === 'object' && !Array.isArray(v) ? (v as Fields) : {});
const text = (v: unknown) => (typeof v === 'string' ? v.trim() : '');
const label = (s: string) =>
   Object.hasOwn(titles, s.toLowerCase())
      ? titles[s.toLowerCase()]
      : s.replace(/[_-]/g, ' ').replace(/^./, (c) => c.toUpperCase());
function numeric(v: unknown) {
   const n = typeof v === 'number' ? v : text(v) ? Number(v) : NaN;
   return Number.isFinite(n) ? n : null;
}

function formatted(value: number, unit: string, currency: string, scale: string) {
   if (unit === '%' || /^(percent|percentage|ratio)$/i.test(unit)) {
      const percent = unit === 'ratio' || scale === 'fraction' ? value * 100 : value;
      return percent.toLocaleString('en-US', { maximumFractionDigits: 2 }) + '%';
   }
   const code = /^[A-Z]{3}$/.test(unit) ? unit : currency;
   if (/^[A-Z]{3}$/.test(code) && (!unit || unit === code || unit === '$' || unit === 'currency'))
      return value.toLocaleString('en-US', { style: 'currency', currency: code });
   const amount = value.toLocaleString('en-US', { maximumFractionDigits: 2 });
   if (/^[$£€¥₹₦]$/.test(unit)) return unit + amount;
   return !unit || ['#', 'count', 'number'].includes(unit) ? amount : amount + ' ' + unit;
}

function overview(data: Fields) {
   const items = Array.isArray(data.metrics)
      ? data.metrics.map(fields)
      : Object.entries(data)
           .filter(([key]) => Object.hasOwn(titles, key))
           .map(([id, value]): Fields => ({ id, value, ...fields(value) }));
   return items.flatMap((item) => {
      const id = text(item.id);
      const name = text(item.display_name) || text(item.name) || id;
      const value = numeric(item.value);
      if (!name || value === null) return [];
      const unit = text(item.unit);
      const period = text(item.period);
      const days = numeric(item.period_in_days ?? item.period) ?? numeric(/^P(\d+)D$/i.exec(period)?.[1]);
      const description =
         text(item.description) ||
         text(item.timeframe) ||
         (days && days > 0
            ? 'Last ' + days + ' days'
            : /days|month|year/i.test(period)
              ? period
              : id.endsWith('_last_28_days')
                ? 'Last 28 days'
                : id === 'mrr'
                  ? 'Recurring revenue per month'
                  : 'RevenueCat overview');
      return [
         {
            name: label(name),
            description: id === 'active_subscriptions' || label(name).toLowerCase() === 'active subscriptions' ? '' : description,
            value: formatted(value, unit, text(item.currency ?? data.currency), text(item.scale)),
         },
      ];
   });
}

function timestamp(raw: unknown) {
   const n = numeric(raw);
   const time = n === null ? Date.parse(text(raw)) : n < 1e11 ? n * 1000 : n;
   return Number.isFinite(new Date(time).getTime()) ? time : null;
}

function series(data: Fields, chart: string) {
   const measures = Array.isArray(data.measures) ? data.measures : [];
   const segments = Array.isArray(data.segments) ? data.segments : [];
   const values = Array.isArray(data.values) ? data.values : [];
   return values
      .flatMap((raw) => {
         const point: Fields = Array.isArray(raw) ? { cohort: raw[0], value: raw[1] } : fields(raw);
         const time = timestamp(point.cohort ?? point.timestamp ?? point.date);
         const value = numeric(point.value);
         if (time === null || value === null) return [];
         const measure = fields(measures[numeric(point.measure) ?? 0]);
         const segment = fields(segments[numeric(point.segment) ?? 0]);
         const name =
            text(measure.display_name) ||
            text(measure.name) ||
            text(data.display_name) ||
            chartNames[chart] ||
            label(chart);
         const unit =
            text(point.unit) ||
            text(measure.unit) ||
            text(data.yaxis) ||
            text(data.unit) ||
            (chart === 'trial_conversion_rate' ? '%' : '');
         return [
            {
               time,
               name: label(name),
               group: segment.is_total ? 'All' : text(segment.display_name) || text(segment.name),
               partial: point.incomplete === true,
               amount: formatted(value, unit, text(measure.currency ?? data.currency), text(measure.scale)),
            },
         ];
      })
      .sort((a, b) => b.time - a.time);
}

export function ProviderDataTable({ value, chart }: { value: unknown; chart?: string }) {
   if (typeof value === 'string') {
      try {
         value = JSON.parse(value);
      } catch {
         value = null;
      }
   }
   const data = fields(value);
   const empty = (
      <p className="py-6 text-center text-sm text-muted-foreground">
         No metrics reported for this selection.
      </p>
   );
   if (!chart) {
      const cards = overview(data);
      if (!cards.length) return empty;
      return (
         <OverviewCardGrid columns={3}>
            {cards.map((card, i) => (
               <OverviewCard
                  key={card.name + i}
                  label={card.name}
                  value={card.value}
                  description={card.description}
                  icon={
                     /revenue/i.test(card.name) ? CircleDollarSign : /trial/i.test(card.name) ? Timer : Users
                  }
                  color={['#f28c18', '#10b981', '#8b5cf6'][i % 3]}
               />
            ))}
         </OverviewCardGrid>
      );
   }
   const rows = series(data, chart);
   if (!rows.length) return empty;
   const grouped = rows.some((row) => row.group);
   const date = new Intl.DateTimeFormat('en-GB', { dateStyle: 'medium', timeZone: 'UTC' });
   return (
      <div className="space-y-3">
         {chart !== 'actives' && text(data.description) && <p className="text-sm text-muted-foreground">{text(data.description)}</p>}
         <div className="max-h-96 overflow-auto rounded-xl border border-border">
            <table className="w-full text-left text-sm">
               <thead className="sticky top-0 bg-background">
                  <tr>
                     <th>Period start (UTC)</th>
                     <th>Metric</th>
                     {grouped && <th>Group</th>}
                     <th className="text-right">Result</th>
                  </tr>
               </thead>
               <tbody>
                  {rows.map((row, i) => (
                     <tr key={i} className="border-t border-border">
                        <td className="whitespace-nowrap">
                           {date.format(row.time)}{' '}
                           {row.partial && (
                              <span className="rounded bg-amber-500/10 px-2 py-1 text-xs text-amber-600">
                                 Partial
                              </span>
                           )}
                        </td>
                        <td>{row.name}</td>
                        {grouped && <td>{row.group || 'All'}</td>}
                        <td className="text-right font-semibold tabular-nums">{row.amount}</td>
                     </tr>
                  ))}
               </tbody>
            </table>
         </div>
      </div>
   );
}
