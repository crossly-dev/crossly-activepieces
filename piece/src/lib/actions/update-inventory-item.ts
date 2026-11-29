import { HttpMethod } from '@activepieces/pieces-common';
import { Property, createAction } from '@activepieces/pieces-framework';

import { crosslyAuth } from '../auth';
import { crosslyRequest, segment } from '../common/client';
import { flattenRecord } from '../common/flatten';
import { inventoryItemDropdown } from '../common/props';
import { CONDITION_OPTIONS, compact, textList, toCents } from '../common/values';

export const updateInventoryItemAction = createAction({
  auth: crosslyAuth,
  name: 'update_inventory_item',
  classification: 'WRITE',
  displayName: 'Update Inventory Item',
  description: 'Changes the fields you fill in on an inventory item. Empty fields are left as they are.',
  audience: 'both',
  aiMetadata: {
    description:
      'Update fields of one existing Crossly inventory item; only the fields given are changed. To change stock use Set Stock instead (it syncs live listings). Safe to retry.',
    idempotent: true,
  },
  props: {
    item: inventoryItemDropdown(true),
    title: Property.ShortText({ displayName: 'Title', required: false }),
    sku: Property.ShortText({ displayName: 'SKU', required: false }),
    condition: Property.StaticDropdown({ displayName: 'Condition', required: false, options: { options: CONDITION_OPTIONS } }),
    brand: Property.ShortText({ displayName: 'Brand', required: false }),
    size: Property.ShortText({ displayName: 'Size', required: false }),
    colors: Property.Array({ displayName: 'Colors', description: 'Replaces the current colors.', required: false }),
    tags: Property.Array({ displayName: 'Tags', description: 'Replaces the current tags.', required: false }),
    images: Property.Array({ displayName: 'Image URLs', description: 'Replaces the current photos, in order.', required: false }),
    cost: Property.Number({ displayName: 'Cost per Unit', description: 'In dollars.', required: false }),
    notes: Property.LongText({ displayName: 'Notes', required: false }),
    location: Property.ShortText({ displayName: 'Storage Location', required: false }),
  },
  async run(context) {
    const p = context.propsValue;
    const changes = compact({
      defaultTitle: p.title,
      sku: p.sku,
      condition: p.condition,
      brand: p.brand,
      size: p.size,
      color: textList(p.colors),
      tags: textList(p.tags),
      images: textList(p.images),
      costBasisCents: toCents(p.cost),
      notes: p.notes,
      warehouseLocation: p.location,
    });
    if (Object.keys(changes).length === 0) throw new Error('Fill in at least one field to change.');
    const item = await crosslyRequest<Record<string, unknown>>({
      token: context.auth.secret_text,
      method: HttpMethod.PATCH,
      path: `/v1/inventory/${segment(p.item, 'Inventory Item')}`,
      body: changes,
    });
    return flattenRecord(item);
  },
});
