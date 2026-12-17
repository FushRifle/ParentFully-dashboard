import { useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/router';
import { useQuery } from '@tanstack/react-query';
import { api } from '@/lib';
import { AppLoadingState } from '@/components/shared/app-loading-state';
import { Button } from '@/components/ui/button';
import type { PaginationMeta } from '@/types/api';

type HistoryRecord = {
   id: number;
   plan_type: string | null;
   status: string | null;
   amount: string | number | null;
   currency: string | null;
   start_date: string | null;
   end_date: string | null;
   created_at: string | null;
   deleted_at: string | null;
};

export default function SubscriptionHistory() {
   const { query, isReady } = useRouter();
   const ownerId = Number(query.ownerId);
   const [page, setPage] = useState(1);
   const history = useQuery({
      queryKey: ['subscription-history', ownerId, page],
      enabled: isReady && Number.isSafeInteger(ownerId) && ownerId > 0,
      queryFn: async ({ signal }) => {
         const response = await api.get<{
            data: HistoryRecord[];
            meta: PaginationMeta & { owner: { name: string | null; email: string | null } };
         }>('/v1/admin/subscriptions', {
            params: { owner_id: ownerId, history: 1, page, per_page: 20, sort_by: 'created_at', sort_direction: 'desc' },
            signal,
         });
         return response.data;
      },
   });
   const owner = history.data?.meta.owner;
   const rows = history.data?.data ?? [];
   const date = (value: string | null) => value ? new Date(value).toLocaleDateString() : '—';

   return <main className="admin-page space-y-5">
      <Link href="/subscriptions" className="admin-back-link">Back to subscription accounts</Link>
      <section className="glass-panel space-y-4 p-5">
         <h1 className="text-xl font-semibold">Subscription history</h1>
         {owner && <p>{owner.name || 'Billing account'} · {owner.email}</p>}
         {isReady && !(Number.isSafeInteger(ownerId) && ownerId > 0) ? <p>Choose a billing account to view its history.</p>
            : history.isPending ? <AppLoadingState message="Loading subscription history…" />
            : history.isError ? <div role="alert"><p>Unable to load subscription history.</p><Button onClick={() => void history.refetch()}>Retry</Button></div>
            : !rows.length ? <p>No subscription records for this account.</p>
            : <div className="overflow-x-auto"><table className="w-full text-left text-sm">
               <thead><tr className="border-b">{['Plan', 'Status', 'Amount', 'Started', 'Ended', 'Recorded'].map(label => <th key={label} className="p-3">{label}</th>)}</tr></thead>
               <tbody>{rows.map(record => <tr key={record.id} className="border-b">
                  <td className="p-3">{record.deleted_at ? record.plan_type ?? `Record #${record.id}` : <Link className="text-primary underline" href={`/subscriptions/${record.id}`}>{record.plan_type ?? `Record #${record.id}`}</Link>}</td>
                  <td className="p-3">{record.status ?? '—'}{record.deleted_at && ' · Deleted'}</td>
                  <td className="p-3">{record.amount == null ? '—' : [record.currency, record.amount].filter(Boolean).join(' ')}</td>
                  <td className="p-3">{date(record.start_date)}</td><td className="p-3">{date(record.end_date)}</td><td className="p-3">{date(record.created_at)}</td>
               </tr>)}</tbody>
            </table></div>}
         {history.data && history.data.meta.last_page > 1 && <nav aria-label="History pages" className="admin-pagination">
            <Button disabled={page <= 1} onClick={() => setPage(page - 1)}>Previous</Button>
            <span>Page {page} of {history.data.meta.last_page}</span>
            <Button disabled={page >= history.data.meta.last_page} onClick={() => setPage(page + 1)}>Next</Button>
         </nav>}
      </section>
   </main>;
}
