import type { CreateService, RotationEntry, UpdateService } from '@app/shared';

/** What recording a plan's change does: add a service, or update one. Null for no change. */
export type ServiceChange =
  { create: CreateService } | { update: UpdateService & { id: number } } | null;

export function changeFor(row: RotationEntry): ServiceChange {
  // A membership perk: record it on the service, on the plan the perk gives.
  const perk = row.plan?.perk;
  const plan = perk
    ? {
        planName: perk.planName,
        perk: { via: perk.via, monthlyPriceCents: row.plan?.monthlyPriceCents ?? 0, endsOn: null },
      }
    : row.planChange && row.plan
      ? { planName: row.plan.name }
      : {};
  const { service } = row;
  if (row.state === 'subscribe') return { create: { providerKey: row.offering.key, ...plan } };
  if (!service) return null;
  if (row.state === 'pause') return { update: { id: service.id, status: 'paused' } };
  if (row.state === 'resume') return { update: { id: service.id, status: 'active', ...plan } };
  if (row.planChange) return { update: { id: service.id, ...plan } };
  return null;
}
