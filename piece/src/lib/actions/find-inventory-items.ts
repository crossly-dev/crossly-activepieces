import { Property, createAction } from '@activepieces/pieces-framework';

import { crosslyAuth } from '../auth';
import { crosslyListAll } from '../common/client';
import { flattenRows } from '../common/flatten';
import { maxResultsProp } from '../common/props';
import { maxResults } from '../common/values';

export const findInventoryItemsAction = createAction({
  auth: crosslyAuth,
  name: 'find_inventory_items',
  classification: 'SEARCH',
  displayName: 'Find Inventory Items',
  description: 'Finds inventory items by text, exact SKU or status, or everything changed since a time.',
  audience: 'both',
  aiMetadata: {
    description:
      'Search Crossly inventory items and return them as rows. Use the exact SKU filter to map a supplier product to its item, or "changed since" to sync changes. Returns an empty list when nothing matches.',
    idempotent: true,
  },
  props: {
    search: Property.ShortText({ displayName: 'Search', description: 'Matches title, brand, SKU and notes.', required: false }),
    sku: Property.ShortText({ displayName: 'Exact SKU', required: false }),
    status: Property.StaticDropdown({
      displayName: 'Status',
      required: false,
      options: {
        options: [
          { label: 'Active', value: 'active' },
          { label: 'Sold', value: 'sold' },
          { label: 'Archived', value: 'archived' },
        ],
      },
    }),
    updatedSince: Property.DateTime({ displayName: 'Changed Since', description: 'Only items created or changed at or after this time, oldest first.', required: false }),
    max: maxResultsProp(),
  },
  async run(context) {
    const p = context.propsValue;
    const rows = await crosslyListAll<Record<string, unknown>>({
      token: context.auth.secret_text,
      path: '/v1/inventory',
      query: { search: p.search, sku: p.sku, status: p.status, updatedSince: p.updatedSince },
      max: maxResults(p.max),
    });
    return flattenRows(rows);
  },
});
