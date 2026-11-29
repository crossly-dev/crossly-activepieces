import { HttpMethod } from '@activepieces/pieces-common';
import { Property, createAction } from '@activepieces/pieces-framework';

import { crosslyAuth } from '../auth';
import { crosslyRequest, idempotencyKeyFor } from '../common/client';
import { inventoryItemDropdown } from '../common/props';

type BulkQuantityResult = { affected?: number; skipped?: number; bulkJobId?: string | null };

export const setStockAction = createAction({
  auth: crosslyAuth,
  name: 'set_stock',
  classification: 'WRITE',
  displayName: 'Set Stock',
  description: "Sets, adds to or subtracts from an item's stock. Its live listings on every marketplace follow.",
  audience: 'both',
  aiMetadata: {
    description:
      'Change the available stock of one Crossly inventory item and sync it to its live marketplace listings. Use "set" for an absolute count (safe to repeat) or "add"/"subtract" for a delta (repeating applies it again).',
    idempotent: false,
  },
  props: {
    item: inventoryItemDropdown(true),
    mode: Property.StaticDropdown({
      displayName: 'Change',
      required: true,
      defaultValue: 'set',
      options: {
        options: [
          { label: 'Set stock to', value: 'set' },
          { label: 'Add to stock', value: 'add' },
          { label: 'Subtract from stock', value: 'subtract' },
        ],
      },
    }),
    value: Property.Number({ displayName: 'Quantity', description: 'The new stock, or how many to add or subtract.', required: true }),
  },
  async run(context) {
    const { item, mode, value } = context.propsValue;
    if (!Number.isInteger(value) || value < 0) throw new Error('Quantity must be a whole number, 0 or more.');
    const result = await crosslyRequest<BulkQuantityResult>({
      token: context.auth.secret_text,
      method: HttpMethod.POST,
      path: '/v1/inventory/bulk-quantity',
      idempotencyKey: idempotencyKeyFor(context.run.id, context.step.name),
      body: { ids: [item], mode, value },
    });
    return {
      inventory_item_id: item,
      changed: (result.affected ?? 0) > 0,
      affected: result.affected ?? 0,
      skipped: result.skipped ?? 0,
      sync_job_id: result.bulkJobId ?? null,
    };
  },
});
