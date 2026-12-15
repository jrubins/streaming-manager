import type { Meta, StoryObj } from '@storybook/react-vite';
import { expect, fn, userEvent, waitFor, within } from 'storybook/test';
import { storyShow } from '@/test/story-data';
import { WatchlistRow } from './watchlist-row';

const returning = { aired: 4, next: { number: 5, airDate: '2027-01-16' }, ended: false };

const meta = {
  title: 'Watchlist/WatchlistRow',
  component: WatchlistRow,
  args: {
    show: storyShow({ id: 1, title: 'The Bear', seasonsWatched: 1, seasons: returning }),
    providerName: (key: string) => ({ netflix: 'Netflix' })[key] ?? key,
    householdKeys: new Set(['netflix']),
    onChange: fn(),
    onRemove: fn(),
  },
} satisfies Meta<typeof WatchlistRow>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Watching: Story = {
  play: async ({ canvasElement, args }) => {
    const canvas = within(canvasElement);
    await expect(canvas.getByText('On season 2 of 4')).toBeInTheDocument();
    // Newest seasons first.
    await userEvent.click(canvas.getByRole('combobox', { name: 'Where you are in The Bear' }));
    const body = within(canvasElement.ownerDocument.body);
    await expect(body.getAllByRole('option').map((o) => o.textContent)).toEqual([
      'Caught up',
      'On season 4',
      'On season 3',
      'On season 2',
      'On season 1',
      'Not started',
    ]);
    await userEvent.keyboard('{Escape}');
    await waitFor(() => expect(body.queryByRole('listbox')).not.toBeInTheDocument());
    await userEvent.click(canvas.getByRole('button', { name: 'Finished season 2' }));
    await expect(args.onChange).toHaveBeenCalledWith({ seasonsWatched: 2, started: true });
  },
};

/** A one-season series can be in progress too: "On season 1", not "Not started". */
export const StartedTheOnlySeason: Story = {
  args: {
    show: storyShow({
      id: 5,
      title: 'Pluribus',
      seasons: { aired: 1, next: null, ended: false },
    }),
  },
  play: async ({ canvasElement, args }) => {
    const canvas = within(canvasElement);
    await userEvent.click(canvas.getByRole('combobox', { name: 'Where you are in Pluribus' }));
    const body = within(canvasElement.ownerDocument.body);
    await expect(body.getAllByRole('option').map((o) => o.textContent)).toEqual([
      'Caught up',
      'On season 1',
      'Not started',
    ]);
    await userEvent.click(body.getByRole('option', { name: 'On season 1' }));
    await expect(args.onChange).toHaveBeenCalledWith({ seasonsWatched: 0, started: true });
    await waitFor(() => expect(body.queryByRole('listbox')).not.toBeInTheDocument());
  },
};

/** Started, no season finished: watching season 1. */
export const OnSeasonOne: Story = {
  args: {
    show: storyShow({
      id: 6,
      title: 'Pluribus',
      started: true,
      seasons: { aired: 1, next: null, ended: false },
    }),
  },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await expect(canvas.getByText('On season 1 of 1')).toBeInTheDocument();
    await expect(
      canvas.getByRole('combobox', { name: 'Where you are in Pluribus' }),
    ).toHaveTextContent('On season 1');
  },
};

export const ComingBack: Story = {
  args: { show: storyShow({ id: 2, title: 'The Bear', seasonsWatched: 4, seasons: returning }) },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await expect(canvas.getByText('Caught up through season 4')).toBeInTheDocument();
    await expect(
      canvas.getByText(/Season 5 · Jan 16 · on the plan for January/),
    ).toBeInTheDocument();
    await expect(canvas.queryByRole('button', { name: /Finished season/ })).not.toBeInTheDocument();
  },
};

export const DateNotAnnounced: Story = {
  args: {
    show: storyShow({
      id: 3,
      title: 'Slow Horses',
      seasonsWatched: 5,
      seasons: { aired: 5, next: { number: 6, airDate: null }, ended: false },
    }),
  },
};

export const Movie: Story = {
  args: { show: storyShow({ id: 4, title: 'Northbound', mediaType: 'movie' }) },
  play: async ({ canvasElement, args }) => {
    await userEvent.click(
      within(canvasElement).getByRole('button', { name: 'Mark Northbound watched' }),
    );
    await expect(args.onChange).toHaveBeenCalledWith({ watched: true });
  },
};
