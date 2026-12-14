import type { Meta, StoryObj } from '@storybook/react-vite';
import { expect, fn, userEvent, within } from 'storybook/test';
import { SHOWS } from '@/test/story-data';
import { RouterDecorator } from '@/test/router-decorator';
import { AddTitlesSheet } from './add-titles-sheet';

const meta = {
  title: 'Watch plan/AddTitlesSheet',
  component: AddTitlesSheet,
  decorators: [RouterDecorator],
  args: {
    open: true,
    onOpenChange: fn(),
    monthLabel: 'January',
    titles: [SHOWS.harbor, SHOWS.signal, SHOWS.lights],
    streamsOn: () => 'Netflix',
    onAdd: fn(),
  },
} satisfies Meta<typeof AddTitlesSheet>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {
  play: async ({ canvasElement, args }) => {
    // The sheet renders in a portal, outside the story's canvas.
    const body = within(canvasElement.ownerDocument.body);
    await userEvent.click(body.getByRole('button', { name: /^Add Signal Fires to January/ }));
    await expect(args.onAdd).toHaveBeenCalledWith(
      expect.objectContaining({ title: 'Signal Fires' }),
    );
  },
};

export const NothingToAdd: Story = {
  args: { titles: [] },
  play: async ({ canvasElement }) => {
    const body = within(canvasElement.ownerDocument.body);
    await expect(body.getByText(/Everything on your watchlist has a month/)).toBeInTheDocument();
  },
};
