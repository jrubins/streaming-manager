import * as Sentry from '@sentry/node';
import {
  optimizePlan,
  planAlternatives,
  availableFrom,
  isoToday,
  perkActive,
  type CatalogProvider,
  type OptimizedPlan,
  type OptimizerOffering,
  type PerkOffer,
  type Preferences,
  type ProviderPlan,
  type Service,
  type WatchlistShow,
  type RotationPlan,
} from '@app/shared';
import { HttpError } from '../../lib/http-error.ts';
import type { CatalogService } from '../catalog/catalog.service.ts';
import { channelsFor } from '../catalog/channel-catalog.ts';
import { offersFor } from '../catalog/perk-catalog.ts';
import type { HouseholdService } from '../household/household.service.ts';
import type { StreamingServicesService } from '../streaming-services/streaming-services.service.ts';
import type { WatchlistService } from '../watchlist/watchlist.service.ts';

/**
 * This month's plan: the cheapest set of subscriptions, each on its cheapest plan that meets
 * the household's preferences, that carries the unwatched watchlist; plus what it would cost
 * under other preferences.
 */
export function createRotationService(
  households: HouseholdService,
  catalog: CatalogService,
  services: StreamingServicesService,
  watchlist: WatchlistService,
) {
  /** The region's catalog; without TMDB (unconfigured or down), only what's subscribed. */
  async function regionCatalog(userId: string): Promise<CatalogProvider[]> {
    try {
      return await catalog.providers(userId);
    } catch (error) {
      if (!(error instanceof HttpError && error.code === 'tmdb_unavailable')) {
        Sentry.captureException(error);
      }
      return [];
    }
  }

  /**
   * What any plan is built from: the household's subscriptions (with perks that still apply),
   * everything it could subscribe to, its watchlist and needed channels, and its preferences.
   */
  async function inputs(userId: string): Promise<PlanInputs> {
    await watchlist.refreshStale(userId);
    const [
      { region },
      preferences,
      serviceList,
      shows,
      available,
      { memberships },
      { channels },
      { services: everyMonth },
    ] = await Promise.all([
      households.context(userId),
      households.preferences(userId),
      services.list(userId),
      watchlist.list(userId),
      regionCatalog(userId),
      households.memberships(userId),
      households.channels(userId),
      households.everyMonth(userId),
    ]);

    // A perk past its last day no longer applies: the service costs its regular price.
    const today = isoToday();
    const pinned = new Set(everyMonth);
    const subscriptions = serviceList.map((service) => ({
      ...service,
      perk: perkActive(service.perk, today) ? service.perk : null,
      // Wanted every month and subscribed to directly: kept, on its current plan.
      alwaysKeep: pinned.has(service.providerKey),
    }));

    const offerings: OptimizerOffering[] = withMembershipPerks(
      available,
      offersFor(region).offers,
      new Set(memberships),
    );
    for (const subscription of subscriptions) {
      if (!offerings.some((offering) => offering.key === subscription.providerKey)) {
        offerings.push(catalog.fallbackOffering(region, subscription));
      }
    }

    // Each needed channel counts like a title: covered by any service that carries it.
    const wanted = new Set(channels);
    const channelNeeds: ChannelNeed[] = channelsFor(region)
      .filter((channel) => wanted.has(channel.key))
      .map((channel, index) => ({
        id: -(index + 1),
        providerKeys: channel.carriers,
        watched: false,
        channelName: channel.name,
      }));

    // A service wanted every month is needed every month, like a channel: any offering that
    // includes it covers it (Disney+ alone, or a bundle with Disney+).
    const nameOf = (key: string) => offerings.find((o) => o.key === key)?.name ?? key;
    const everyMonthNeeds: ChannelNeed[] = everyMonth.map((key, index) => ({
      id: -(10_000 + index),
      providerKeys: [key],
      watched: false,
      channelName: `${nameOf(key)} every month`,
    }));

    return {
      preferences,
      subscriptions,
      offerings,
      shows,
      channelNeeds: [...channelNeeds, ...everyMonthNeeds],
      everyMonth,
    };
  }

  return {
    inputs,

    async plan(userId: string): Promise<RotationPlan> {
      const { preferences, subscriptions, offerings, shows, channelNeeds } = await inputs(userId);
      // Only what can be watched now: not a caught-up series waiting for its next season.
      const today = isoToday();
      const now = shows.filter((show) => availableFrom(show, today) === today);
      const input = { subscriptions, offerings, shows: [...now, ...channelNeeds], preferences };
      const plan = optimizePlan(input);
      return {
        preferences,
        ...splitNeeds(plan),
        alternatives: planAlternatives(input, plan),
      };
    },
  };
}

export interface PlanInputs {
  preferences: Preferences;
  subscriptions: (Service & { perk: Service['perk']; alwaysKeep: boolean })[];
  offerings: OptimizerOffering[];
  shows: WatchlistShow[];
  /** Needed channels, and the services wanted every month. */
  channelNeeds: ChannelNeed[];
  /** Keys of the services wanted every month. */
  everyMonth: string[];
}

/** A plan's entries and uncovered needs, with channels told apart from titles. */
export function splitNeeds<S>(plan: OptimizedPlan<S, Need>) {
  return {
    ...plan,
    entries: plan.entries.map((entry) => ({
      ...entry,
      shows: titlesOf(entry.shows),
      channels: channelsOf(entry.shows),
    })),
    uncovered: titlesOf(plan.uncovered),
    uncoveredChannels: channelsOf(plan.uncovered),
  };
}

/** A needed channel, in the shape of a watchlist title for the optimizer. */
export interface ChannelNeed {
  id: number;
  providerKeys: readonly string[];
  watched: false;
  channelName: string;
}
type Need = WatchlistShow | ChannelNeed;
const isChannel = (need: Need): need is ChannelNeed => 'channelName' in need;
const titlesOf = (needs: readonly Need[]) => needs.flatMap((n) => (isChannel(n) ? [] : [n]));
const channelsOf = (needs: readonly Need[]) =>
  needs.flatMap((n) => (isChannel(n) ? [n.channelName] : []));

/**
 * Each offering, with an extra plan for every perk of a membership the household has: the
 * perk's plan features at the perk's price ("Premium (Walmart+)", $0).
 */
function withMembershipPerks(
  available: readonly CatalogProvider[],
  offers: readonly PerkOffer[],
  memberships: ReadonlySet<string>,
): OptimizerOffering[] {
  return available.map((offering) => {
    const perkPlans: ProviderPlan[] = offers.flatMap((offer) => {
      if (offer.providerKey !== offering.key || !memberships.has(offer.membershipKey)) return [];
      if (offer.monthlyPriceCents === null) return [];
      const base = offering.plans.find((plan) => plan.name === offer.planName);
      if (!base) return [];
      return [
        {
          ...base,
          name: `${base.name} (${offer.membershipName})`,
          monthlyPriceCents: offer.monthlyPriceCents,
          perk: {
            offerId: offer.id,
            via: offer.membershipName,
            url: offer.url,
            planName: base.name,
          },
        },
      ];
    });
    return perkPlans.length === 0
      ? offering
      : { ...offering, plans: [...offering.plans, ...perkPlans] };
  });
}

export type RotationService = ReturnType<typeof createRotationService>;
