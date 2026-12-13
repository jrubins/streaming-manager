import type { Meta, StoryObj } from '@storybook/react-vite';
import { expect, fn, userEvent, within } from 'storybook/test';
import { SHOWS } from '@/test/story-data';
import { moveOptions } from './months';
import { STORY_MONTHS } from './story-months';
import { TitleRow } from './title-row';

const meta = {
  title: 'Watch plan/TitleRow',
  component: TitleRow,
  decorators: [(Story) => <ul className="max-w-xl">{Story()}</ul>],
  args: {
    show: SHOWS.lights,
    streamsOn: 'Netflix and Hulu',
    options: moveOptions(STORY_MONTHS, SHOWS.lights, '2027-01'),
    onMove: fn(),
  },
} satisfies Meta<typeof TitleRow>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {
  play: async ({ canvasElement, args }) => {
    const body = within(canvasElement.ownerDocument.body);
    await userEvent.click(body.getByRole('button', { name: 'Move Harbor Lights' }));
    // December already has Netflix, which carries it.
    await expect(
      body.getByRole('menuitem', { name: /December.*Netflix already planned/ }),
    ).toBeInTheDocument();
    await userEvent.click(body.getByRole('menuitem', { name: /Unscheduled/ }));
    await expect(args.onMove).toHaveBeenCalledWith(null);
  },
};

export const Compact: Story = { args: { compact: true } };
