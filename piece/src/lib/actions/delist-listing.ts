import { HttpMethod } from '@activepieces/pieces-common';
import { createAction } from '@activepieces/pieces-framework';

import { crosslyAuth } from '../auth';
import { crosslyRequest, idempotencyKeyFor, segment } from '../common/client';
import { listingDropdown, platformsMultiSelect } from '../common/props';

type JobsResult = { jobs?: { platform?: string; jobId?: string }[] };

export const delistListingAction = createAction({
  auth: crosslyAuth,
  name: 'delist_listing',
  classification: 'DESTRUCTIVE',
  displayName: 'Delist Listing',
  description: 'Takes a listing down from every marketplace (or the ones you pick).',
  audience: 'both',
  aiMetadata: {
    description:
      "End one Crossly listing's live marketplace copies, everywhere or on the chosen marketplaces. Not needed after a sale: Crossly's sale cascade already delists the other copies. Relisting means crossposting again.",
    idempotent: false,
  },
  props: {
    listing: listingDropdown(true),
    platforms: platformsMultiSelect('Only on These Marketplaces', 'Leave empty to delist everywhere the listing is live.', false),
  },
  async run(context) {
    const p = context.propsValue;
    const result = await crosslyRequest<JobsResult>({
      token: context.auth.secret_text,
      method: HttpMethod.DELETE,
      path: `/v1/listings/${segment(p.listing, 'Listing')}`,
      query: { platforms: p.platforms },
      idempotencyKey: idempotencyKeyFor(context.run.id, context.step.name),
    });
    const jobs = Array.isArray(result.jobs) ? result.jobs : [];
    return {
      listing_id: p.listing,
      queued_platforms: jobs.map((j) => j.platform).filter(Boolean).join(', '),
      queued_count: jobs.length,
    };
  },
});
