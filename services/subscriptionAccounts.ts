import { api } from '@/lib';
import type { PaginationMeta } from '@/types/api';

type AccountPage<T> = { data: T[]; meta: PaginationMeta };
const size = 20;

// Paid is a dashboard grouping. Keep the API category and billing reason on each account.
export async function subscriptionAccounts<T>(
   category: string,
   search: string,
   page: number,
   signal: AbortSignal,
): Promise<AccountPage<T>> {
   const read = async (filter: string, current: number) => {
      const { data } = await api.get<AccountPage<T>>('/v2/admin/subscription-accounts', {
         params: {
            page: current,
            per_page: size,
            category: filter,
            include_statistics: 0,
            search: search || undefined,
         },
         signal,
      });
      return data;
   };
   if (category !== 'paid') return read(category, page);

   // Verified accounts come first. A combined page can straddle two unverified pages.
   const paid = await read('paid', page);
   const offset = Math.max(0, (page - 1) * size - paid.meta.total);
   const start = Math.floor(offset / size) + 1;
   const extra = await read('unverified', start);
   const total = Number(paid.meta.total) + Number(extra.meta.total);
   const rows = [...paid.data, ...extra.data.slice(offset % size)];
   if (rows.length < size && start < extra.meta.last_page) {
      rows.push(...(await read('unverified', start + 1)).data);
   }
   return {
      data: rows.slice(0, size),
      meta: { current_page: page, total, per_page: size, last_page: Math.max(1, Math.ceil(total / size)) },
   };
}
