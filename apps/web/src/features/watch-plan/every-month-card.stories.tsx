import type { Meta, StoryObj } from '@storybook/react-vite';
import { expect, fn, userEvent, within } from 'storybook/test';
import { EveryMonthCard } from './every-month-card';

const service = (key: string, name: string) => ({ key, name, logoUrl: null });
const DISNEY = service('disney-plus', 'Disney+');
const HULU = service('hulu', 'Hulu');
const NETFLIX = service('netflix', 'Netflix');
const PEACOCK = service('peacock', 'Peacock');

const meta = {
  title: 'Watch plan/EveryMonthCard',
  component: EveryMonthCard,
  decorators: [
    (Story) => (
      <div className="max-w-xs">
        <Story />
      </div>
    ),
  ],
  args: {
    services: [DISNEY],
    available: [DISNEY, HULU, NETFLIX, PEACOCK],
    onChange: fn(),
  },
} satisfies Meta<typeof EveryMonthCard>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {
  play: async ({ canvasElement, args }) => {
    const canvas = within(canvasElement);
    await userEvent.click(canvas.getByRole('button', { name: 'Stop keeping Disney+ every month' }));
    await expect(args.onChange).toHaveBeenCalledWith([]);
  },
};

export const AddsAService: Story = {
  play: async ({ canvasElement, args }) => {
    const canvas = within(canvasElement);
    await userEvent.click(canvas.getByRole('button', { name: 'Add a service' }));
    // The sheet renders in a portal, outside the story's canvas.
    const body = within(canvasElement.ownerDocument.body);
    const choices = await body.findByRole('list', { name: 'Services to keep every month' });
    // Already kept every month: not offered again.
    await expect(within(choices).queryByText('Disney+')).not.toBeInTheDocument();
    await userEvent.type(body.getByRole('searchbox', { name: 'Find a service' }), 'pea');
    await expect(within(choices).queryByText('Netflix')).not.toBeInTheDocument();
    await userEvent.click(body.getByRole('button', { name: 'Keep Peacock every month' }));
    await expect(args.onChange).toHaveBeenCalledWith(['disney-plus', 'peacock']);
  },
};

export const Empty: Story = {
  args: { services: [] },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await expect(canvas.getByText(/Services you want every month/)).toBeInTheDocument();
  },
};
