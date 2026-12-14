import type { Meta, StoryObj } from '@storybook/react-vite';
import { expect, fn, userEvent, within } from 'storybook/test';
import { MonthServices } from './month-services';
import { SERVICES, storyEntry } from '@/test/story-data';
import { STORY_MONTHS } from './story-months';

const [december, january] = STORY_MONTHS;

const meta = {
  title: 'Watch plan/MonthServices',
  component: MonthServices,
  args: { month: '2026-12', entries: december?.entries ?? [], current: true, onDone: fn() },
} satisfies Meta<typeof MonthServices>;

export default meta;
type Story = StoryObj<typeof meta>;

/** This month: changes to make now, each with Done. */
export const ThisMonth: Story = {
  play: async ({ canvasElement, args }) => {
    const canvas = within(canvasElement);
    await expect(canvas.getByText('Pause now')).toBeInTheDocument();
    await userEvent.click(canvas.getByRole('button', { name: /Done: Pause now Hulu/ }));
    await expect(args.onDone).toHaveBeenCalledWith(expect.objectContaining({ state: 'pause' }));
  },
};

/** A later month: when to make each change, no Done. */
export const LaterMonth: Story = {
  args: { month: '2027-01', entries: january?.entries ?? [], current: false },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await expect(canvas.getByText('Resume Jan 1')).toBeInTheDocument();
    await expect(canvas.getByText('Pause by Jan 1')).toBeInTheDocument();
    await expect(canvas.queryByRole('button', { name: /Done/ })).not.toBeInTheDocument();
  },
};

/**
 * Hulu is wanted every month, but this month a bundle that has Hulu is needed anyway: Hulu on
 * its own is paused, and both rows say why.
 */
export const EveryMonthInABundle: Story = {
  args: {
    everyMonth: [{ key: 'hulu', name: 'Hulu', logoUrl: null }],
    entries: [
      storyEntry({ key: 'hulu', state: 'pause', service: SERVICES.hulu }),
      storyEntry({ key: 'disney-hulu-espn-select', state: 'subscribe', plannedCostCents: 2199 }),
    ],
  },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await expect(canvas.getByText('Hulu every month')).toBeInTheDocument();
    await expect(
      canvas.getByText(/Hulu comes with Disney\+, Hulu & ESPN Select/),
    ).toBeInTheDocument();
  },
};
