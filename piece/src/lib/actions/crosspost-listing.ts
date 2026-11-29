import { HttpMethod } from '@activepieces/pieces-common';
import { Property, createAction } from '@activepieces/pieces-framework';

import { crosslyAuth } from '../auth';
import { crosslyRequest, idempotencyKeyFor, isRecord } from '../common/client';
import { flattenRecord } from '../common/flatten';
import { inventoryItemDropdown, platformsMultiSelect } from '../common/props';
import { CONDITION_OPTIONS, compact, textList } from '../common/values';

type CreateListingResult = {
  listing?: Record<string, unknown>;
  jobs?: { platform?: string; jobId?: string }[];
  skipped?: unknown[];
  warnings?: unknown[];
  existing?: boolean;
};

export const crosspostListingAction = createAction({
  auth: crosslyAuth,
  name: 'crosspost_listing',
  classification: 'WRITE',
  displayName: 'Crosspost Listing',
  description: 'Creates a listing and publishes it to the marketplaces you pick, in one step.',
  audience: 'both',
  aiMetadata: {
    description:
      'Create a Crossly listing and queue it for publishing on each chosen marketplace (eBay, Poshmark, Mercari, Depop, the Crossly Shop and so on). Link an inventory item so the sale cascade can delist it everywhere when it sells. Publishing is asynchronous: watch the New Listing trigger for each marketplace going live. A repeat with the same reference id returns the existing listing.',
    idempotent: false,
  },
  props: {
    platforms: platformsMultiSelect('Marketplaces', 'Where to publish. Only marketplaces you have connected in Crossly are shown.', true),
    item: inventoryItemDropdown(false, 'The inventory item this listing sells. Recommended: it fills in defaults, and a sale anywhere delists the others.'),
    createInventoryItem: Property.Checkbox({
      displayName: 'Also Create the Inventory Item',
      description: 'With no inventory item selected, create one from this listing too.',
      required: false,
      defaultValue: true,
    }),
    title: Property.ShortText({ displayName: 'Title', required: true }),
    description: Property.LongText({ displayName: 'Description', required: false }),
    price: Property.Number({ displayName: 'Price', description: 'In dollars, for example 84 or 84.50.', required: true }),
    images: Property.Array({ displayName: 'Image URLs', description: 'Public HTTPS links to the photos, in order. Leave empty to use the inventory item\'s photos.', required: false }),
    condition: Property.StaticDropdown({ displayName: 'Condition', required: false, options: { options: CONDITION_OPTIONS } }),
    brand: Property.ShortText({ displayName: 'Brand', required: false }),
    size: Property.ShortText({ displayName: 'Size', required: false }),
    tags: Property.Array({ displayName: 'Tags', required: false }),
    referenceId: Property.ShortText({
      displayName: 'Reference ID',
      description: 'Your own id for this listing, such as a SKU or product id. Sending the same one again returns the listing already made instead of a duplicate.',
      required: false,
    }),
  },
  async run(context) {
    const p = context.propsValue;
    if (!Number.isFinite(p.price) || p.price <= 0) throw new Error('Price must be more than 0.');
    const result = await crosslyRequest<CreateListingResult>({
      token: context.auth.secret_text,
      method: HttpMethod.POST,
      path: '/v1/listings',
      idempotencyKey: idempotencyKeyFor(context.run.id, context.step.name),
      body: compact({
        platforms: p.platforms,
        inventoryItemId: p.item,
        createInventoryItem: p.item ? undefined : p.createInventoryItem !== false,
        clientReferenceId: p.referenceId,
        condition: p.condition,
        brand: p.brand,
        data: compact({
          title: p.title,
          description: p.description,
          price: p.price,
          images: textList(p.images),
          size: p.size,
          tags: textList(p.tags),
        }),
      }),
    });
    const jobs = Array.isArray(result.jobs) ? result.jobs : [];
    return {
      ...flattenRecord(isRecord(result.listing) ? result.listing : {}, 'listing'),
      already_existed: result.existing === true,
      queued_platforms: jobs.map((j) => j.platform).filter(Boolean).join(', '),
      queued_count: jobs.length,
      skipped: Array.isArray(result.skipped) && result.skipped.length ? JSON.stringify(result.skipped) : null,
      warnings: Array.isArray(result.warnings) && result.warnings.length ? JSON.stringify(result.warnings) : null,
    };
  },
});
