import { useQuery } from '@tanstack/react-query';
import { getDashboardStats } from '@/services/adminService';

export const useUserStats = () => {
     const dashboard = useQuery({ queryKey: ['dashboard'], queryFn: getDashboardStats });
     const stats = dashboard.data ?? null;
     return {
          stats,
          totalUsers: stats?.total_users ?? 0,
          newUsers: stats?.new_users_this_month ?? 0,
          premiumUsers: stats?.total_premium_users ?? stats?.active_subscriptions ?? 0,
          loading: dashboard.isPending,
          error: dashboard.error?.message ?? null,
          refresh: dashboard.refetch,
     };
};
