import { count } from './metrics';
import React from 'react';
import Image from 'next/image';
import { useQuery } from '@tanstack/react-query';
import { supabase } from '@/supabase/client';
import { Baby, CircleDollarSign, DollarSign, Home, LucideIcon, MessageSquare } from 'lucide-react';
import type { AdminDashboardStats } from '../../types/api';
import { OverviewCard, OverviewCardGrid } from '../shared/overview-card';

type StatItem = {
   id: string;
   label: string;
   description: string;
   value: number | null;
   icon: LucideIcon;
   href: string;
   color: string;
   tint: string;
   illustration: string | null;
   illustrationAlt: string;
};

export const OverviewStats = ({
   dashboardStats,
   premiumAccounts,
   premiumLoading,
   loading,
   error,
}: {
   dashboardStats: AdminDashboardStats | null;
   premiumAccounts: number | null;
   premiumLoading: boolean;
   loading: boolean;
   error: string | null;
}) => {
   const feedbackCount = useQuery({
      queryKey: ['feedbacks', 'overview-count'],
      queryFn: async () => {
         const { count, error } = await supabase.from('feedbacks').select('id', { count: 'exact', head: true });
         if (error) throw error;
         return count;
      },
   });

   const items: StatItem[] = [
      {
         id: 'families',
         label: 'Active Families',
         description: 'Families currently active',
         value: dashboardStats?.active_families ?? 0,
         icon: Home,
         href: '/families',
         color: '#10b981',
         tint: 'rgba(16,185,129,.1)',
         illustration: '/illustrations/overview/users.webp',
         illustrationAlt: 'A family together at home',
      },
      {
         id: 'children',
         label: 'Total Children',
         description: 'Children across all families',
         value: dashboardStats?.total_children ?? 0,
         icon: Baby,
         href: '/families',
         color: '#ec4899',
         tint: 'rgba(236,72,153,.1)',
         illustration: '/illustrations/overview/children.png',
         illustrationAlt: 'Children learning together',
      },
      {
         id: 'premium',
         label: 'Premium Accounts',
         description: 'Billing owners with premium access',
         value: premiumAccounts,
         icon: CircleDollarSign,
         href: '/subscriptions',
         color: '#14b8a6',
         tint: 'rgba(20,184,166,.1)',
         illustration: '/illustrations/overview/sub.png',
         illustrationAlt: 'Premium subscriptions',
      },
      {
         id: 'feedback',
         label: 'Feedbacks',
         description: 'Feedback, ideas, and bug reports',
         value: feedbackCount.data ?? null,
         icon: MessageSquare,
         href: '/feedbacks',
         color: '#8b5cf6',
         tint: 'rgba(139,92,246,.1)',
         illustration: null,
         illustrationAlt: '',
      },
   ];

   return (
      <section aria-label="Platform statistics">
         {error && (
            <div className="overview-error">
               <span />
               {error}
            </div>
         )}
         <OverviewCardGrid columns={4}>
            {items.map((item) => (
               <OverviewCard
                  key={item.id}
                  label={item.label}
                  value={count(item.value).toLocaleString()}
                  description={item.description}
                  icon={item.icon}
                  color={item.color}
                  href={item.href}
                  loading={item.id === 'feedback' ? feedbackCount.isPending : item.id === 'premium' ? premiumLoading : loading}
                  illustration={
                     item.illustration === 'dollar-sign' ? (
                        <DollarSign aria-hidden="true" />
                     ) : item.illustration ? (
                        <Image
                           src={item.illustration}
                           alt={item.illustrationAlt}
                           fill
                           loading="eager"
                           sizes="(max-width: 720px) 145px, 12vw"
                           style={{ objectFit: 'contain', objectPosition: 'right bottom' }}
                        />
                     ) : undefined
                  }
               />
            ))}
         </OverviewCardGrid>
      </section>
   );
};
