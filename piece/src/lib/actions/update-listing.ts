import { HttpMethod } from '@activepieces/pieces-common';
import { Property, createAction } from '@activepieces/pieces-framework';

import { crosslyAuth } from '../auth';
import { crosslyRequest, idempotencyKeyFor, segment } from '../common/client';
import { listingDropdown, platformsMultiSelect } from '../common/props';
import { compact } from '../common/values';

type JobsResult = { jobs?: { platform?: string; jobId?: string }[] };

export const updateListingAction = createAction({
  auth: crosslyAuth,
  name: 'update_listing',
  classification: 'WRITE',
  displayName: 'Update Listing',
  description: 'Changes the price, title or description of a listing on every marketplace it is live on (or the ones you pick).',
  audience: 'both',
  aiMetadata: {
    description:
      "Push new price, title or description for one Crossly listing to its live marketplace copies (all of them, or the chosen subset). The change is queued per marketplace. Setting the same values again is harmless.",
    idempotent: true,
  },
  props: {
    listing: listingDropdown(true),
    price: Property.Number({ displayName: 'New Price', description: 'In dollars.', required: false }),
    title: Property.ShortText({ displayName: 'New Title', required: false }),
    description: Property.LongText({ displayName: 'New Description', required: false }),
    platforms: platformsMultiSelect('Only on These Marketplaces', 'Leave empty to update everywhere the listing is live.', false),
  },
  async run(context) {
    const p = context.propsValue;
    const changes = compact({ price: p.price ?? undefined, title: p.title, description: p.description });
    if (Object.keys(changes).length === 0) throw new Error('Fill in at least one of New Price, New Title or New Description.');
    const result = await crosslyRequest<JobsResult>({
      token: context.auth.secret_text,
      method: HttpMethod.PATCH,
      path: `/v1/listings/${segment(p.listing, 'Listing')}`,
      idempotencyKey: idempotencyKeyFor(context.run.id, context.step.name),
      body: compact({ changes, platforms: p.platforms }),
    });
    const jobs = Array.isArray(result.jobs) ? result.jobs : [];
    return {
      listing_id: p.listing,
      queued_platforms: jobs.map((j) => j.platform).filter(Boolean).join(', '),
      queued_count: jobs.length,
    };
  },
});
