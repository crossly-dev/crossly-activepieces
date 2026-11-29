import { HttpMethod } from '@activepieces/pieces-common';
import { Property, createAction } from '@activepieces/pieces-framework';

import { crosslyAuth } from '../auth';
import { crosslyRequest, idempotencyKeyFor } from '../common/client';
import { flattenRecord } from '../common/flatten';
import { CONDITION_OPTIONS, compact, textList, toCents } from '../common/values';

export const createInventoryItemAction = createAction({
  auth: crosslyAuth,
  name: 'create_inventory_item',
  classification: 'WRITE',
  displayName: 'Create Inventory Item',
  description: 'Adds an item to your Crossly inventory, ready to crosspost.',
  audience: 'both',
  aiMetadata: {
    description:
      'Create one inventory item (the physical thing you sell) in Crossly. Use before crossposting when the item is not in inventory yet; to list it at the same time use Crosspost Listing with "Also create the inventory item". Retries within one run are recognised and do not create a duplicate.',
    idempotent: false,
  },
  props: {
    title: Property.ShortText({ displayName: 'Title', description: 'The item title, used as the default listing title.', required: true }),
    sku: Property.ShortText({ displayName: 'SKU', description: 'Your own stock code. Must be unique in your inventory.', required: false }),
    quantity: Property.Number({ displayName: 'Quantity', description: 'How many units you have. Defaults to 1.', required: false, defaultValue: 1 }),
    condition: Property.StaticDropdown({ displayName: 'Condition', required: false, options: { options: CONDITION_OPTIONS } }),
    brand: Property.ShortText({ displayName: 'Brand', required: false }),
    size: Property.ShortText({ displayName: 'Size', required: false }),
    colors: Property.Array({ displayName: 'Colors', description: 'For example "Blue".', required: false }),
    tags: Property.Array({ displayName: 'Tags', required: false }),
    images: Property.Array({ displayName: 'Image URLs', description: 'Public HTTPS links to the photos, in order. The first is the cover.', required: false }),
    cost: Property.Number({ displayName: 'Cost per Unit', description: 'What one unit cost you, in dollars (for net profit).', required: false }),
    notes: Property.LongText({ displayName: 'Notes', description: 'Private notes. Never shown to buyers.', required: false }),
    location: Property.ShortText({ displayName: 'Storage Location', description: 'Where the item sits, for example "Shelf B3".', required: false }),
  },
  async run(context) {
    const p = context.propsValue;
    const item = await crosslyRequest<Record<string, unknown>>({
      token: context.auth.secret_text,
      method: HttpMethod.POST,
      path: '/v1/inventory',
      idempotencyKey: idempotencyKeyFor(context.run.id, context.step.name),
      body: compact({
        defaultTitle: p.title,
        sku: p.sku,
        quantity: p.quantity ?? undefined,
        condition: p.condition,
        brand: p.brand,
        size: p.size,
        color: textList(p.colors),
        tags: textList(p.tags),
        images: textList(p.images),
        costBasisCents: toCents(p.cost),
        notes: p.notes,
        warehouseLocation: p.location,
      }),
    });
    return flattenRecord(item);
  },
});
