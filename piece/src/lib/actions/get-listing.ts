import { HttpMethod } from '@activepieces/pieces-common';
import { createAction } from '@activepieces/pieces-framework';

import { crosslyAuth } from '../auth';
import { crosslyRequest, segment } from '../common/client';
import { flattenRecord } from '../common/flatten';
import { listingDropdown } from '../common/props';

export const getListingAction = createAction({
  auth: crosslyAuth,
  name: 'get_listing',
  classification: 'READ',
  displayName: 'Get Listing',
  description: 'Gets one listing, with its status on each marketplace.',
  audience: 'both',
  aiMetadata: {
    description: 'Read one Crossly listing by id, including each marketplace copy and its status (pending, active, sold, delisted, failed). To search listings use Find Listings.',
    idempotent: true,
  },
  props: {
    listing: listingDropdown(true),
  },
  async run(context) {
    const listing = await crosslyRequest<Record<string, unknown>>({
      token: context.auth.secret_text,
      method: HttpMethod.GET,
      path: `/v1/listings/${segment(context.propsValue.listing, 'Listing')}`,
    });
    return flattenRecord(listing);
  },
});
