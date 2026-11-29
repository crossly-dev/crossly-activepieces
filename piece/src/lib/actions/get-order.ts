import { HttpMethod } from '@activepieces/pieces-common';
import { createAction } from '@activepieces/pieces-framework';

import { crosslyAuth } from '../auth';
import { crosslyRequest, segment } from '../common/client';
import { flattenRecord } from '../common/flatten';
import { orderDropdown } from '../common/props';

export const getOrderAction = createAction({
  auth: crosslyAuth,
  name: 'get_order',
  classification: 'READ',
  displayName: 'Get Order',
  description: 'Gets one order: buyer, shipping address, money and tracking.',
  audience: 'both',
  aiMetadata: {
    description: 'Read one Crossly order by id, with the buyer, ship-to address, sale price, fees, carrier and tracking status. To look an order up by its number use Find Orders.',
    idempotent: true,
  },
  props: {
    order: orderDropdown(true),
  },
  async run(context) {
    const order = await crosslyRequest<Record<string, unknown>>({
      token: context.auth.secret_text,
      method: HttpMethod.GET,
      path: `/v1/orders/${segment(context.propsValue.order, 'Order')}`,
    });
    return flattenRecord(order);
  },
});
