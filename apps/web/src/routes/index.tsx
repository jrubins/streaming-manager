import { createFileRoute } from '@tanstack/react-router';
import { watchPlanQueryOptions } from '@/features/watch-plan/queries';
import { WatchPlanPage } from '@/pages/watch-plan-page';

export const Route = createFileRoute('/')({
  loader: ({ context }) => context.queryClient.ensureQueryData(watchPlanQueryOptions),
  component: WatchPlanPage,
});
