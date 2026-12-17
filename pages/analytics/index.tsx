import React, { useEffect, useMemo, useState } from 'react';
import ChatAvatarWrapper from '@/components/Avatar/ChatAvatarWrapper';
import {
   Activity,
   BarChart3,
   Clock3,
   Globe2,
   MonitorSmartphone,
   Route,
   Users,
} from 'lucide-react';
import {
   Table,
   TableBody,
   TableCell,
   TableHead,
   TableHeader,
   TableRow,
} from '@/components/ui/table';
import { api } from '@/lib';
import { useQuery } from '@tanstack/react-query';
import { useUserStats } from '@/hooks/user/useUserStats';
import { SegmentedTabs } from '@/components/shared/segmented-tabs';
import type { UserSession } from '@/services/sessionService';
import type { AdminRecentActivity, PaginationMeta } from '@/types/api';
import { usePageSearch } from '@/lib/context/searchContext';
import { OverviewCard, OverviewCardGrid } from '@/components/shared/overview-card';
import { TableExport } from '@/components/shared/table-export';
import { AppLoadingState } from '@/components/shared/app-loading-state';
import dynamic from 'next/dynamic';
import { DeviceShowcase } from '@/components/analytics/device-showcase';
import { CountryMap } from '@/components/analytics/country-map';

const BarChartComponent = dynamic(
   () => import('@/components/charts/bar-chart').then((module) => module.BarChartComponent),
   { ssr: false },
);
const LineChartComponent = dynamic(
   () => import('@/components/charts/line-chart').then((module) => module.LineChartComponent),
   { ssr: false },
);
const PieChartComponent = dynamic(
   () => import('@/components/charts/pie-chart').then((module) => module.PieChartComponent),
   { ssr: false },
);

type AnalyticsSession = UserSession & {
   user_name?: string;
   user_email?: string;
   user_profile_image?: string;
   profile_image?: string;
};

const activityColumns = [
   { key: 'family', label: 'Family and role' },
   { key: 'actor', label: 'Actor' },
   { key: 'action', label: 'Action' },
   { key: 'details', label: 'Details' },
   { key: 'date', label: 'Recorded' },
] as const;

type ActivityData = {
   recent_activity?: AdminRecentActivity[];
   total_sessions: number;
   unique_users: number;
   avg_duration_seconds: number;
   top_platform: string | null;
   daily_app_opens: { date: string; count: number }[];
   top_screens: { screen: string; count: number }[];
   platform_breakdown: { platform: string; count: number; percentage: number }[];
};

type DemographicsData = {
   total_users: number;
   onboarding_rate: number;
   demographics_filled_rate: number;
   country_count: number;
   top_countries: { country: string; count: number }[];
};

const periods = [
   { value: '7d', label: '7 days' },
   { value: '30d', label: '30 days' },
   { value: 'all', label: 'All time' },
];

const formatDuration = (seconds?: number | null) => {
   if (seconds == null || !Number.isFinite(Number(seconds))) return '—';
   const roundedSeconds = Math.max(0, Math.round(Number(seconds)));
   if (roundedSeconds < 60) return `${roundedSeconds}s`;
   const minutes = Math.floor(roundedSeconds / 60);
   const remainingSeconds = roundedSeconds % 60;
   return remainingSeconds ? `${minutes}m ${remainingSeconds}s` : `${minutes}m`;
};

const formatScreenName = (value?: string | null) =>
   value?.trim() === '/' ? 'Homescreen' : value || '—';

export default function AnalyticsPage() {
   const { search } = usePageSearch();
   const [period, setPeriod] = useState('30d');
   const [platform, setPlatform] = useState('all');
   const [view, setView] = useState<'activity' | 'sessions'>('activity');
   const [sessionPage, setSessionPage] = useState(1);
   const familyView = view === 'activity';
   const dashboard = useUserStats();
   const params = { period, ...(platform !== 'all' ? { platform } : {}) };
   const activityQuery = useQuery({
      queryKey: ['internal-analytics', 'activity', params],
      queryFn: async ({ signal }) =>
         (await api.get<{ data: ActivityData }>('/v1/admin/analytics/activity', { params, signal })).data.data,
   });
   const demographicsQuery = useQuery({
      queryKey: ['internal-analytics', 'demographics', params],
      queryFn: async ({ signal }) =>
         (await api.get<{ data: DemographicsData }>('/v1/admin/analytics/demographics', { params, signal })).data.data,
   });
   const sessionsQuery = useQuery({
      queryKey: ['internal-analytics', 'sessions', params, sessionPage],
      enabled: !familyView,
      queryFn: async ({ signal }) =>
         (await api.get<{ data: PaginationMeta & { data: AnalyticsSession[] } }>('/v1/admin/analytics/sessions', {
            params: { ...params, page: sessionPage, per_page: 20 },
            signal,
         })).data.data,
   });
   const activity = activityQuery.data;
   const demographics = demographicsQuery.data;
   const loading = activityQuery.isPending || demographicsQuery.isPending;
   const error = activityQuery.error?.message ?? demographicsQuery.error?.message;
   const sessions = sessionsQuery.data?.data ?? [];
   const sessionMeta = sessionsQuery.data;
   const recentActivity = activity?.recent_activity ?? dashboard.stats?.recent_activity;
   const tableLoading = familyView ? !recentActivity && dashboard.loading : sessionsQuery.isPending;
   const tableError = familyView ? (!recentActivity && dashboard.error) : sessionsQuery.error?.message;
   const visibleActivity = useMemo(() => {
      const query = search.trim().toLowerCase();
      return (recentActivity ?? []).map(event => ({
         id: event.id,
         family: event.actor_label || [event.family_name, event.actor_role].filter(Boolean).join(' · ') || '—',
         actor: event.actor_name || event.actor_role || 'Actor not recorded',
         action: event.action.replace(/_/g, ' '),
         details: event.description || event.model_type || '—',
         date: event.created_at ? new Date(event.created_at).toLocaleString() : '—',
         timestamp: event.created_at,
      })).filter(event => {
         if (period !== 'all' && event.timestamp && Date.parse(event.timestamp) < Date.now() - parseInt(period, 10) * 86400000) return false;
         return [event.family, event.actor, event.action, event.details, event.date]
            .some(value => value.toLowerCase().includes(query));
      });
   }, [recentActivity, period, search]);

   useEffect(() => {
      setSessionPage(1);
   }, [period, platform]);

   const maxDailyOpens = Math.max(
      ...(activity?.daily_app_opens ?? []).map((item) => item.count),
      1,
   );
   const maxScreenViews = Math.max(
      ...(activity?.top_screens ?? []).map((item) => item.count),
      1,
   );
   const maxCountryUsers = Math.max(
      ...(demographics?.top_countries ?? []).map((item) => item.count),
      1,
   );

   const metrics = useMemo(
      () => [
         {
            label: 'Total sessions',
            value: activity?.total_sessions,
            detail: 'Recorded app visits',
            icon: Activity,
            color: '#8b83ff',
         },
         {
            label: 'Unique users',
            value: activity?.unique_users,
            detail: 'People using the app',
            icon: Users,
            color: '#10b981',
         },
         {
            label: 'Average session',
            value: formatDuration(activity?.avg_duration_seconds),
            detail: 'Time spent per visit',
            icon: Clock3,
            color: '#f97316',
         },
         {
            label: 'Onboarding',
            value: demographics ? `${demographics.onboarding_rate}%` : undefined,
            detail: 'Completion rate',
            icon: Route,
            color: '#3b82f6',
         },
         {
            label: 'Countries',
            value: demographics?.country_count,
            detail: 'Customer locations',
            icon: Globe2,
            color: '#ec4899',
         },
         {
            label: 'Top platform',
            value: activity?.top_platform ?? '—',
            detail: 'Most-used platform',
            icon: MonitorSmartphone,
            color: '#14b8a6',
         },
      ],
      [activity, demographics],
   );

   const visibleSessions = useMemo(() => {
      const query = search.trim().toLowerCase();
      return sessions.filter(
         (session) =>
            !query ||
            [
               session.user_name,
               session.user_email,
               session.platform,
               session.device_model,
               session.app_version,
               formatScreenName(session.last_screen),
            ].some((value) => String(value ?? '').toLowerCase().includes(query)),
      );
   }, [search, sessions]);

   return (
      <div className="admin-page analytics-page">
         <div className="glass-panel glass-hero">
            <div className="flex flex-wrap items-center justify-between gap-5">
               <div className="flex items-center gap-4">
                  <span className="analytics-hero-icon">
                     <BarChart3 size={20} />
                  </span>
                  <div>
                     <p className="section-kicker">Product intelligence</p>
                     <h2 className="m-0 mt-1 text-[1.4rem] font-semibold">Analytics</h2>
                     <p className="mt-1 text-sm text-muted-foreground">
                        Understand app usage, engagement and customer behaviour.
                     </p>
                  </div>
               </div>
               <div className="flex flex-wrap items-center gap-3">
                  <div className="analytics-periods">
                     {periods.map((item) => (
                        <button
                           key={item.value}
                           className={period === item.value ? 'active' : ''}
                           onClick={() => setPeriod(item.value)}
                           type="button"
                        >
                           {item.label}
                        </button>
                     ))}
                  </div>
                  <select
                     value={platform}
                     onChange={(event) => setPlatform(event.target.value)}
                     aria-label="Platform"
                     className="rounded-md border bg-background px-3 py-2 text-sm"
                  >
                     <option value="all">All platforms</option>
                     <option value="ios">iOS</option>
                     <option value="android">Android</option>
                  </select>
               </div>
            </div>
         </div>

         {error && <div className="analytics-error">{error}</div>}

         <OverviewCardGrid columns={3}>
            {metrics.map((metric) => (
               <OverviewCard
                  key={metric.label}
                  label={metric.label}
                  value={
                     typeof metric.value === 'number'
                        ? metric.value.toLocaleString()
                        : metric.value ?? '—'
                  }
                  description={metric.detail}
                  icon={metric.icon}
                  color={metric.color}
                  loading={loading}
               />
            ))}
         </OverviewCardGrid>

         <section aria-label="App opens" className="mb-5 w-full">
            <div className="analytics-panel analytics-trend glass-panel">
               <PanelTitle
                  icon={<Activity size={17} />}
                  title="App opens"
                  subtitle={`Daily activity · ${periods.find((item) => item.value === period)?.label
                     }`}
               />
               {loading ? (
                  <PanelLoading />
               ) : activity?.daily_app_opens?.length ? (
                  <BarChartComponent embedded height={300} data={activity.daily_app_opens.map((item) => ({ label: new Date(item.date).toLocaleDateString([], { month: 'short', day: 'numeric' }), value: item.count, color: '#8b83ff' }))} />
               ) : (
                  <Empty text="No app-open activity recorded for this period." />
               )}
            </div>

         </section>

         {!loading && activity?.platform_breakdown?.length ? <DeviceShowcase platforms={activity.platform_breakdown} /> : null}

         {/**
         <section aria-label="Activity charts" className="mb-5 min-w-0">
            {loading ? (
               <AppLoadingState message="Loading charts…" />
            ) : (
               <div className="min-w-0">
                  {activity?.top_screens?.length ? (
                     <BarChartComponent
                        title="Screen usage"
                        height={240}
                        data={activity.top_screens.slice(0, 7).map((item, index) => ({
                           label: formatScreenName(item.screen),
                           value: item.count,
                           color: ['#f28c18', '#10b981', '#3b82f6', '#8b5cf6'][index % 4],
                        }))}
                     />
                  ) : (
                     <div className="glass-panel p-6 text-sm text-muted-foreground">
                        No screen usage to chart.
                     </div>
                  )}
               </div>
            )}
         </section>
          */}

         <div className="analytics-secondary-grid">
            <section className="analytics-panel glass-panel">
               <PanelTitle
                  icon={<Route size={17} />}
                  title="Top screens"
                  subtitle="Most visited areas"
               />
               {loading ? (
                  <PanelLoading />
               ) : activity?.top_screens?.length ? (
                  <RankedList
                     items={activity.top_screens.map((item) => ({
                        label: formatScreenName(item.screen),
                        value: item.count,
                     }))}
                     maximum={maxScreenViews}
                     suffix="views"
                  />
               ) : (
                  <Empty text="No screen activity recorded." />
               )}
            </section>

            <section className="analytics-panel glass-panel">
               <PanelTitle
                  icon={<Globe2 size={17} />}
                  title="Top countries"
                  subtitle={`${demographics?.demographics_filled_rate ?? 0}% demographic coverage`}
               />
               {loading ? (
                  <PanelLoading />
               ) : demographics?.top_countries?.length ? (
                  <CountryMap countries={demographics.top_countries} />
               ) : (
                  <Empty text="No country data recorded." />
               )}
            </section>
         </div>

         <section className="analytics-panel analytics-sessions glass-panel">
            <div className="analytics-session-header">
               <PanelTitle
                  icon={<Clock3 size={17} />}
                  title={familyView ? 'Recent family activity' : 'Individual sessions'}
                  subtitle={familyView ? `${visibleActivity.length} recent actions across all platforms` : `${sessionMeta?.total.toLocaleString() ?? '—'} sessions`}
               />
               <div className="flex flex-wrap items-center gap-3">
                  <SegmentedTabs
                     ariaLabel="Activity table view"
                     value={view}
                     onChange={value => setView(value === 'activity' ? 'activity' : 'sessions')}
                     tabs={[{ value: 'activity', label: 'Family activity' }, { value: 'sessions', label: 'Sessions' }]}
                  />
                  {familyView ? (
                     <TableExport rows={visibleActivity} filename="family-activity" title="Family activity" columns={[...activityColumns]} />
                  ) : <>
                     <select
                        value={platform}
                        onChange={(event) => setPlatform(event.target.value)}
                        aria-label="Filter sessions by platform"
                        className="rounded-md border bg-background px-3 py-2 text-sm"
                     >
                        <option value="all">All platforms</option>
                        <option value="ios">iOS only</option>
                        <option value="android">Android only</option>
                     </select>
                     <TableExport
                        rows={visibleSessions}
                        filename="analytics-sessions"
                        title="Analytics sessions"
                        columns={[
                           { key: 'user_name', label: 'User' },
                           { key: 'user_email', label: 'Email' },
                           { key: 'platform', label: 'Platform' },
                           { key: 'device_model', label: 'Device' },
                           { key: 'app_version', label: 'Version' },
                           {
                              key: 'last_screen',
                              label: 'Last screen',
                              value: (session) => formatScreenName(session.last_screen),
                           },
                           {
                              key: 'duration_seconds',
                              label: 'Duration',
                              value: (session) => formatDuration(session.duration_seconds),
                           },
                           { key: 'opened_at', label: 'Opened' },
                        ]}
                     />
                  </>}
               </div>
            </div>

            {tableLoading ? (
               <PanelLoading />
            ) : tableError ? (
               <div role="alert" className="analytics-error">
                  {tableError}
                  <button type="button" className="ml-3 underline" onClick={() => void (familyView ? dashboard.refresh() : sessionsQuery.refetch())}>Retry</button>
               </div>
            ) : (familyView ? visibleActivity.length : visibleSessions.length) ? (
               <>
                  <div className="analytics-table-wrap">
                     <Table>
                        <TableHeader>
                           <TableRow>
                              {familyView ? activityColumns.map(column => (
                                 <TableHead key={column.key}>{column.label.toUpperCase()}</TableHead>
                              )) : <>
                              <TableHead>USER</TableHead>
                              <TableHead>PLATFORM</TableHead>
                              <TableHead>DEVICE</TableHead>
                              <TableHead>VERSION</TableHead>
                              <TableHead>LAST SCREEN</TableHead>
                              <TableHead>DURATION</TableHead>
                              <TableHead>OPENED</TableHead>
                              </>}
                           </TableRow>
                        </TableHeader>
                        <TableBody>
                           {familyView ? visibleActivity.map(event => (
                              <TableRow key={event.id}>
                                 {activityColumns.map(column => (
                                    <TableCell key={column.key}>{event[column.key]}</TableCell>
                                 ))}
                              </TableRow>
                           )) : visibleSessions.map((session) => (
                              <TableRow key={session.id}>
                                 <TableCell>
                                    <div className="flex items-center gap-3">
                                       <ChatAvatarWrapper
                                          profile_image={
                                             session.user?.profile_image ??
                                             session.user_profile_image ??
                                             session.profile_image
                                          }
                                          contactName={session.user_name ?? session.user?.name}
                                          size={36}
                                       />
                                       <div>
                                          <span className="block text-sm font-semibold">
                                             {session.user_name ?? 'Unknown'}
                                          </span>
                                          <span className="block text-xs text-muted-foreground">
                                             {session.user_email ?? '—'}
                                          </span>
                                       </div>
                                    </div>
                                 </TableCell>
                                 <TableCell>
                                    <span className="analytics-platform-pill">
                                       {session.platform ?? '—'}
                                    </span>
                                 </TableCell>
                                 <TableCell>{session.device_model ?? '—'}</TableCell>
                                 <TableCell>{session.app_version ?? '—'}</TableCell>
                                 <TableCell>{formatScreenName(session.last_screen)}</TableCell>
                                 <TableCell>{formatDuration(session.duration_seconds)}</TableCell>
                                 <TableCell>
                                    {session.opened_at
                                       ? new Date(session.opened_at).toLocaleString()
                                       : '—'}
                                 </TableCell>
                              </TableRow>
                           ))}
                        </TableBody>
                     </Table>
                  </div>

                  {!familyView && sessionMeta && sessionMeta.last_page > 1 && (
                     <nav className="admin-pagination" aria-label="Session pages">
                        <button
                           disabled={sessionPage <= 1 || loading}
                           onClick={() => setSessionPage((value) => value - 1)}
                           type="button"
                        >
                           Previous
                        </button>
                        <span>
                           Page {sessionMeta.current_page} of {sessionMeta.last_page}
                        </span>
                        <button
                           disabled={sessionPage >= sessionMeta.last_page || loading}
                           onClick={() => setSessionPage((value) => value + 1)}
                           type="button"
                        >
                           Next
                        </button>
                     </nav>
                  )}
               </>
            ) : (
               <Empty
                  text={
                     familyView
                        ? 'No recent family actions match these filters.'
                        : search
                        ? 'No sessions match this search.'
                        : 'No sessions recorded for these filters.'
                  }
               />
            )}
         </section>
      </div>
   );
}

const PanelTitle = ({
   icon,
   title,
   subtitle,
}: {
   icon: React.ReactNode;
   title: string;
   subtitle: string;
}) => (
   <header className="analytics-panel-title">
      <span>{icon}</span>
      <div>
         <h3>{title}</h3>
         <p>{subtitle}</p>
      </div>
   </header>
);

const PanelLoading = () => (
   <AppLoadingState message="Loading analytics…" minHeight={150} />
);

const Empty = ({ text }: { text: string }) => (
   <div className="analytics-empty">
      <BarChart3 size={20} />
      <p>{text}</p>
   </div>
);

const RankedList = ({
   items,
   maximum,
   suffix,
}: {
   items: { label: string; value: number }[];
   maximum: number;
   suffix: string;
}) => (
   <div className="analytics-ranked-list">
      {items.slice(0, 8).map((item, index) => (
         <div key={`${item.label}-${index}`}>
            <span>{String(index + 1).padStart(2, '0')}</span>
            <section>
               <div>
                  <strong>{item.label}</strong>
                  <small>
                     {item.value.toLocaleString()} {suffix}
                  </small>
               </div>
               <i>
                  <b
                     style={{
                        width: `${Math.max((item.value / maximum) * 100, 4)}%`,
                     }}
                  />
               </i>
            </section>
         </div>
      ))}
   </div>
);
