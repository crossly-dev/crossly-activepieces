import { HttpMethod } from '@activepieces/pieces-common';
import { Property } from '@activepieces/pieces-framework';

import { crosslyAuth } from '../auth';
import { CrosslyList, crosslyRequest } from './client';

const CONNECT_FIRST = 'Connect your Crossly account first';

type InventoryRow = { id: string; defaultTitle?: string | null; sku?: string | null; quantityAvailable?: number | null };
type ListingRow = { id: string; title?: string | null; name?: string | null; sku?: string | null; status?: string | null; price?: string | number | null };
type OrderRow = { id: string; platform?: string | null; platformOrderId?: string | null; orderNumber?: string | null; status?: string | null; buyerUsername?: string | null };
type OfferRow = { id: string; amountCents?: number | null; listedTotalCents?: number | null; isBundle?: boolean | null; status?: string | null };
type PlatformRow = { id: string; name?: string };
type AccountRow = { platform: string; status?: string; platformUsername?: string | null };
type ConnectionRow = { platform: string; isActive?: boolean };

function money(cents: number | null | undefined): string {
  return typeof cents === 'number' ? `$${(cents / 100).toFixed(2)}` : '';
}

export const inventoryItemDropdown = (required: boolean, description?: string) =>
  Property.Dropdown({
    auth: crosslyAuth,
    displayName: 'Inventory Item',
    description: description ?? 'The item, by title and SKU. Your 100 most recently updated items are listed; to use another, map its ID from an earlier step.',
    required,
    refreshers: [],
    options: async ({ auth }) => {
      if (!auth) return { disabled: true, options: [], placeholder: CONNECT_FIRST };
      const result = await crosslyRequest<CrosslyList<InventoryRow>>({
        token: auth.secret_text,
        method: HttpMethod.GET,
        path: '/v1/inventory',
        query: { limit: 100 },
      });
      return {
        disabled: false,
        placeholder: result.data.length ? 'Select an item' : 'No inventory items yet',
        options: result.data.map((item) => ({
          label: `${item.defaultTitle || 'Untitled item'}${item.sku ? ` (${item.sku})` : ''}${typeof item.quantityAvailable === 'number' ? ` · ${item.quantityAvailable} in stock` : ''}`,
          value: item.id,
        })),
      };
    },
  });

export const listingDropdown = (required: boolean) =>
  Property.Dropdown({
    auth: crosslyAuth,
    displayName: 'Listing',
    description: 'The listing, by title. Your 100 most recent listings are shown; to use another, map its ID from an earlier step.',
    required,
    refreshers: [],
    options: async ({ auth }) => {
      if (!auth) return { disabled: true, options: [], placeholder: CONNECT_FIRST };
      const result = await crosslyRequest<CrosslyList<ListingRow>>({
        token: auth.secret_text,
        method: HttpMethod.GET,
        path: '/v1/listings',
        query: { limit: 100 },
      });
      return {
        disabled: false,
        placeholder: result.data.length ? 'Select a listing' : 'No listings yet',
        options: result.data.map((listing) => ({
          label: `${listing.title || listing.name || 'Untitled listing'}${listing.sku ? ` (${listing.sku})` : ''}${listing.status ? ` · ${listing.status}` : ''}`,
          value: listing.id,
        })),
      };
    },
  });

export const orderDropdown = (required: boolean) =>
  Property.Dropdown({
    auth: crosslyAuth,
    displayName: 'Order',
    description: 'The order. Your 100 most recent orders are shown; to use another, map its ID from an earlier step (for example the "New Order" trigger).',
    required,
    refreshers: [],
    options: async ({ auth }) => {
      if (!auth) return { disabled: true, options: [], placeholder: CONNECT_FIRST };
      const result = await crosslyRequest<CrosslyList<OrderRow>>({
        token: auth.secret_text,
        method: HttpMethod.GET,
        path: '/v1/orders',
        query: { limit: 100 },
      });
      return {
        disabled: false,
        placeholder: result.data.length ? 'Select an order' : 'No orders yet',
        options: result.data.map((order) => ({
          label: `${order.platform ?? 'order'} ${order.orderNumber || order.platformOrderId || order.id}${order.buyerUsername ? ` · ${order.buyerUsername}` : ''}${order.status ? ` · ${order.status}` : ''}`,
          value: order.id,
        })),
      };
    },
  });

export const pendingOfferDropdown = () =>
  Property.Dropdown({
    auth: crosslyAuth,
    displayName: 'Offer',
    description: 'A pending offer. To answer an offer as it arrives, map the offer ID from the "New Offer" trigger instead.',
    required: true,
    refreshers: [],
    options: async ({ auth }) => {
      if (!auth) return { disabled: true, options: [], placeholder: CONNECT_FIRST };
      const result = await crosslyRequest<{ offers?: OfferRow[] }>({
        token: auth.secret_text,
        method: HttpMethod.GET,
        path: '/v1/offers',
        query: { status: 'pending', limit: 100 },
      });
      const offers = result.offers ?? [];
      return {
        disabled: false,
        placeholder: offers.length ? 'Select an offer' : 'No pending offers',
        options: offers.map((offer) => ({
          label: `${money(offer.amountCents)} offer${offer.listedTotalCents ? ` on ${money(offer.listedTotalCents)}` : ''}${offer.isBundle ? ' (bundle)' : ''}`,
          value: offer.id,
        })),
      };
    },
  });

/** The marketplaces this seller has connected, named the way Crossly names them. */
async function connectedPlatforms(token: string): Promise<{ label: string; value: string }[]> {
  const [platforms, accounts, connections] = await Promise.all([
    crosslyRequest<CrosslyList<PlatformRow>>({ token, method: HttpMethod.GET, path: '/v1/platforms' }),
    crosslyRequest<CrosslyList<AccountRow>>({ token, method: HttpMethod.GET, path: '/v1/accounts' }).catch(() => ({ data: [] })),
    crosslyRequest<CrosslyList<ConnectionRow>>({ token, method: HttpMethod.GET, path: '/v1/connections' }).catch(() => ({ data: [] })),
  ]);
  const names = new Map(platforms.data.map((p) => [p.id, p.name ?? p.id]));
  const connected = new Set<string>(['crossly']);
  for (const account of accounts.data) connected.add(account.platform);
  for (const connection of connections.data) if (connection.isActive !== false) connected.add(connection.platform);
  return [...connected]
    .map((id) => ({ value: id, label: id === 'crossly' ? 'Crossly Shop' : (names.get(id) ?? id) }))
    .sort((a, b) => a.label.localeCompare(b.label));
}

export const platformsMultiSelect = (displayName: string, description: string, required: boolean) =>
  Property.MultiSelectDropdown({
    auth: crosslyAuth,
    displayName,
    description,
    required,
    refreshers: [],
    options: async ({ auth }) => {
      if (!auth) return { disabled: true, options: [], placeholder: CONNECT_FIRST };
      return { disabled: false, options: await connectedPlatforms(auth.secret_text) };
    },
  });

export const platformDropdown = (description: string) =>
  Property.Dropdown({
    auth: crosslyAuth,
    displayName: 'Marketplace',
    description,
    required: false,
    refreshers: [],
    options: async ({ auth }) => {
      if (!auth) return { disabled: true, options: [], placeholder: CONNECT_FIRST };
      return { disabled: false, placeholder: 'Any marketplace', options: await connectedPlatforms(auth.secret_text) };
    },
  });

export const maxResultsProp = () =>
  Property.Number({
    displayName: 'Max Results',
    description: 'Stop after this many rows (up to 500). Pages of 100 are fetched until then.',
    required: false,
    defaultValue: 100,
  });
