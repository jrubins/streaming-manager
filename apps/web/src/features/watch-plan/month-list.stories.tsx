import type { Meta, StoryObj } from '@storybook/react-vite';
import { expect, fn, userEvent, within } from 'storybook/test';
import { MonthList } from './month-list';
import { STORY_MONTHS } from './story-months';

const meta = {
  title: 'Watch plan/MonthList',
  component: MonthList,
  args: { months: STORY_MONTHS, selected: '2026-12', onSelect: fn(), onDrop: fn() },
} satisfies Meta<typeof MonthList>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {
  play: async ({ canvasElement, args }) => {
    const canvas = within(canvasElement);
    const december = canvas.getByRole('button', { name: /December/ });
    await expect(december).toHaveAttribute('aria-current', 'true');
    await expect(december).toHaveTextContent('saves $12.49');
    await userEvent.click(canvas.getByRole('button', { name: /January/ }));
    await expect(args.onSelect).toHaveBeenCalledWith('2027-01');
  },
};

export const Dragging: Story = { args: { dragging: true } };
