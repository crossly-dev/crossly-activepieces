import { HttpMethod } from '@activepieces/pieces-common';
import { createAction } from '@activepieces/pieces-framework';

import { crosslyAuth } from '../auth';
import { crosslyRequest, segment } from '../common/client';
import { flattenRecord } from '../common/flatten';
import { inventoryItemDropdown } from '../common/props';

export const getInventoryItemAction = createAction({
  auth: crosslyAuth,
  name: 'get_inventory_item',
  classification: 'READ',
  displayName: 'Get Inventory Item',
  description: 'Gets one inventory item: stock, price, photos and where it is listed.',
  audience: 'both',
  aiMetadata: {
    description: 'Read one Crossly inventory item by id, including its stock counts and marketplace listings. To look items up by SKU or text use Find Inventory Items.',
    idempotent: true,
  },
  props: {
    item: inventoryItemDropdown(true),
  },
  async run(context) {
    const item = await crosslyRequest<Record<string, unknown>>({
      token: context.auth.secret_text,
      method: HttpMethod.GET,
      path: `/v1/inventory/${segment(context.propsValue.item, 'Inventory Item')}`,
    });
    return flattenRecord(item);
  },
});
