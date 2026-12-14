import type { WatchPlan } from '@app/shared';
import { Plus, Search, X } from 'lucide-react';
import { useState } from 'react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from '@/components/ui/sheet';
import { ServiceLogo } from '@/features/rotation/service-logo';
import { useIsMobile } from '@/hooks/use-mobile';

type Choice = WatchPlan['everyMonth'][number];

interface EveryMonthCardProps {
  /** The services wanted every month. */
  services: readonly Choice[];
  /** Services that can be added (single services in the region). */
  available: readonly Choice[];
  onChange: (keys: string[]) => void;
  pending?: boolean;
}

/**
 * Services the household wants every month, for one-offs: added and removed right here. Each
 * month's plan covers each one the cheapest way, on its own or in a bundle.
 */
export function EveryMonthCard({
  services,
  available,
  onChange,
  pending = false,
}: EveryMonthCardProps) {
  const isMobile = useIsMobile();
  const [adding, setAdding] = useState(false);
  const [query, setQuery] = useState('');
  const keys = services.map((s) => s.key);
  const search = query.trim().toLowerCase();
  const choices = available.filter(
    (s) => !keys.includes(s.key) && (!search || s.name.toLowerCase().includes(search)),
  );

  return (
    <section aria-labelledby="every-month-heading" className="surface p-4">
      <h2 id="every-month-heading" className="mb-2 font-semibold">
        Every month
      </h2>
      {services.length === 0 ? (
        <p className="text-sm text-muted-foreground">
          Services you want every month, for one-offs (Disney+ for the kids, say).
        </p>
      ) : (
        <ul className="space-y-1" aria-label="Services wanted every month">
          {services.map((service) => (
            <li key={service.key} className="flex items-center gap-2 text-sm">
              <ServiceLogo service={service} className="size-7 rounded-md" />
              <span className="min-w-0 flex-1 truncate">{service.name}</span>
              <Button
                variant="ghost"
                size="icon-sm"
                disabled={pending}
                aria-label={`Stop keeping ${service.name} every month`}
                onClick={() => onChange(keys.filter((key) => key !== service.key))}
              >
                <X aria-hidden />
              </Button>
            </li>
          ))}
        </ul>
      )}
      <Button
        variant="ghost"
        size="sm"
        className="mt-2 -ml-2 text-primary"
        disabled={pending}
        onClick={() => setAdding(true)}
      >
        <Plus aria-hidden />
        Add a service
      </Button>

      <Sheet open={adding} onOpenChange={setAdding}>
        <SheetContent
          side={isMobile ? 'bottom' : 'right'}
          className={isMobile ? 'max-h-[85svh] rounded-t-2xl' : 'w-full sm:max-w-md'}
        >
          <SheetHeader>
            <SheetTitle>Keep every month</SheetTitle>
            <SheetDescription>
              Each month, the plan covers it the cheapest way: on its own, or in a bundle you need
              anyway.
            </SheetDescription>
          </SheetHeader>
          <div className="relative mx-4">
            <Search
              className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground"
              aria-hidden
            />
            <Input
              type="search"
              aria-label="Find a service"
              placeholder="Find a service…"
              className="pl-9"
              value={query}
              onChange={(event) => setQuery(event.target.value)}
            />
          </div>
          <ul
            aria-label="Services to keep every month"
            className="min-h-0 flex-1 divide-y overflow-y-auto px-4 pb-4"
          >
            {choices.map((service) => (
              <li key={service.key}>
                <button
                  type="button"
                  disabled={pending}
                  onClick={() => {
                    onChange([...keys, service.key]);
                    setAdding(false);
                    setQuery('');
                  }}
                  className="flex w-full items-center gap-3 py-2.5 text-left disabled:opacity-60"
                >
                  <ServiceLogo service={service} className="size-8 rounded-lg" />
                  <span className="flex-1 font-medium">
                    <span className="sr-only">Keep </span>
                    {service.name}
                    <span className="sr-only"> every month</span>
                  </span>
                  <Plus className="size-4 text-primary" aria-hidden />
                </button>
              </li>
            ))}
            {choices.length === 0 ? (
              <li className="py-6 text-center text-sm text-muted-foreground">No services match.</li>
            ) : null}
          </ul>
        </SheetContent>
      </Sheet>
    </section>
  );
}
