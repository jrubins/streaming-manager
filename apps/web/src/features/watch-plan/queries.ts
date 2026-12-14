import {
  EveryMonthSchema,
  ScheduleTitleSchema,
  WatchPlanSchema,
  type ScheduleTitle,
} from '@app/shared';
import { queryOptions, useMutation, useQueryClient } from '@tanstack/react-query';
import { apiRequest } from '@/lib/api';

/**
 * Under the rotation plan's key, so every change that refreshes the plan (services,
 * watchlist, preferences, channels) refreshes the watch plan too.
 */
export const watchPlanQueryOptions = queryOptions({
  queryKey: ['rotation', 'watch-plan'],
  queryFn: () => apiRequest('/watch-plan', WatchPlanSchema),
});

export function useScheduleTitle() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (input: ScheduleTitle) =>
      apiRequest('/watch-plan/items', ScheduleTitleSchema, {
        method: 'PUT',
        body: JSON.stringify(input),
      }),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: watchPlanQueryOptions.queryKey }),
  });
}

export function useAutoPlace() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: () => apiRequest('/watch-plan/auto-place', WatchPlanSchema, { method: 'POST' }),
    onSuccess: (plan) => queryClient.setQueryData(watchPlanQueryOptions.queryKey, plan),
  });
}

/** Replaces the services wanted every month; every plan follows. */
export function useSetEveryMonth() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (services: string[]) =>
      apiRequest('/household/every-month', EveryMonthSchema, {
        method: 'PUT',
        body: JSON.stringify({ services }),
      }),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['rotation'] }),
  });
}
