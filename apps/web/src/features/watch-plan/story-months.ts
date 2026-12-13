import type { WatchPlanMonth } from '@app/shared';
import { SERVICES, SHOWS, storyEntry } from '@/test/story-data';

/** Two months of a sample watch plan, for stories. */
export const STORY_MONTHS: WatchPlanMonth[] = [
  {
    month: '2026-12',
    shows: [SHOWS.harbor],
    entries: [
      storyEntry({
        key: 'netflix',
        state: 'keep',
        service: SERVICES.netflix,
        plannedCostCents: 899,
      }),
      storyEntry({ key: 'hulu', state: 'pause', service: SERVICES.hulu }),
    ],
    uncovered: [],
    costCents: 899,
    keepAllCents: 2148,
    savingsCents: 1249,
  },
  {
    month: '2027-01',
    shows: [SHOWS.lights],
    entries: [
      storyEntry({ key: 'netflix', state: 'pause', service: SERVICES.netflix }),
      storyEntry({ key: 'hulu', state: 'resume', service: SERVICES.hulu, plannedCostCents: 1249 }),
    ],
    uncovered: [],
    costCents: 1249,
    keepAllCents: 2148,
    savingsCents: 899,
  },
];
