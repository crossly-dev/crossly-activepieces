import { Property, createAction } from '@activepieces/pieces-framework';

import { crosslyAuth } from '../auth';
import { crosslyListAll } from '../common/client';
import { flattenRows } from '../common/flatten';
import { maxResultsProp, platformDropdown } from '../common/props';
import { maxResults } from '../common/values';

export const findOrdersAction = createAction({
  auth: crosslyAuth,
  name: 'find_orders',
  classification: 'SEARCH',
  displayName: 'Find Orders',
  description: 'Finds orders by the number the buyer quotes, status or marketplace, or everything changed since a time.',
  audience: 'both',
  aiMetadata: {
    description:
      'Search Crossly orders and return them as rows. "Order Number" matches a Crossly order number or a marketplace order id exactly, for answering a buyer. Returns an empty list when nothing matches.',
    idempotent: true,
  },
  props: {
    orderNumber: Property.ShortText({ displayName: 'Order Number', description: 'A Crossly order number or the marketplace order id, as the buyer quotes it.', required: false }),
    status: Property.StaticDropdown({
      displayName: 'Status',
      required: false,
      options: {
        options: [
          { label: 'Needs fulfillment', value: 'needs_fulfillment' },
          { label: 'Shipped', value: 'shipped' },
          { label: 'In transit', value: 'in_transit' },
          { label: 'Delivered', value: 'delivered' },
          { label: 'Refunded', value: 'refunded' },
          { label: 'Disputed', value: 'disputed' },
        ],
      },
    }),
    platform: platformDropdown('Only orders from this marketplace.'),
    updatedSince: Property.DateTime({ displayName: 'Changed Since', description: 'Only orders created or changed at or after this time.', required: false }),
    max: maxResultsProp(),
  },
  async run(context) {
    const p = context.propsValue;
    const rows = await crosslyListAll<Record<string, unknown>>({
      token: context.auth.secret_text,
      path: '/v1/orders',
      query: { orderNumber: p.orderNumber, status: p.status, platform: p.platform, updatedSince: p.updatedSince },
      max: maxResults(p.max),
    });
    return flattenRows(rows);
  },
});
