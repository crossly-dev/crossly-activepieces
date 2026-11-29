import { Property, createAction } from '@activepieces/pieces-framework';

import { crosslyAuth } from '../auth';
import { crosslyListAll } from '../common/client';
import { flattenRows } from '../common/flatten';
import { maxResultsProp, platformDropdown } from '../common/props';
import { maxResults, textList } from '../common/values';

export const findListingsAction = createAction({
  auth: crosslyAuth,
  name: 'find_listings',
  classification: 'SEARCH',
  displayName: 'Find Listings',
  description: 'Finds listings by marketplace, status, SKU or tag, or everything changed since a time.',
  audience: 'both',
  aiMetadata: {
    description:
      'Search Crossly listings and return them as rows. Use the exact SKU filter to find the listing for a product, "Still Live" to catch sold items not yet delisted everywhere, or "changed since" to sync. Returns an empty list when nothing matches.',
    idempotent: true,
  },
  props: {
    platform: platformDropdown('Only listings on this marketplace.'),
    status: Property.StaticDropdown({
      displayName: 'Status',
      required: false,
      options: {
        options: [
          { label: 'Draft', value: 'draft' },
          { label: 'Active', value: 'active' },
          { label: 'Sold', value: 'sold' },
          { label: 'Ended', value: 'ended' },
        ],
      },
    }),
    sku: Property.ShortText({ displayName: 'Exact SKU', required: false }),
    tags: Property.Array({ displayName: 'Tags', description: 'Listings carrying any of these tags.', required: false }),
    stillLive: Property.Checkbox({ displayName: 'Still Live Only', description: 'Only listings still active on at least one marketplace.', required: false }),
    updatedSince: Property.DateTime({ displayName: 'Changed Since', required: false }),
    max: maxResultsProp(),
  },
  async run(context) {
    const p = context.propsValue;
    const rows = await crosslyListAll<Record<string, unknown>>({
      token: context.auth.secret_text,
      path: '/v1/listings',
      query: {
        platform: p.platform,
        status: p.status,
        sku: p.sku,
        tag: textList(p.tags),
        stillLive: p.stillLive ? true : undefined,
        updatedSince: p.updatedSince,
      },
      max: maxResults(p.max),
    });
    return flattenRows(rows);
  },
});
