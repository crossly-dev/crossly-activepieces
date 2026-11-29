import { HttpMethod } from '@activepieces/pieces-common';
import { Property, createAction } from '@activepieces/pieces-framework';

import { crosslyAuth } from '../auth';
import { crosslyRequest, segment } from '../common/client';
import { pendingOfferDropdown } from '../common/props';
import { toCents } from '../common/values';

type RespondResult = { ok?: boolean; status?: string; floorCents?: number | null; floorSource?: string | null };

export const respondToOfferAction = createAction({
  auth: crosslyAuth,
  name: 'respond_to_offer',
  classification: 'WRITE',
  displayName: 'Respond to Offer',
  description: "Accepts, declines or counters a buyer's offer.",
  audience: 'both',
  aiMetadata: {
    description:
      "Answer one pending buyer offer: accept, decline, or counter at a price. A counter below the listing's price floor is refused by Crossly. An offer can be answered only once.",
    idempotent: false,
  },
  props: {
    offer: pendingOfferDropdown(),
    response: Property.StaticDropdown({
      displayName: 'Response',
      required: true,
      options: {
        options: [
          { label: 'Accept', value: 'accept' },
          { label: 'Decline', value: 'decline' },
          { label: 'Counter', value: 'counter' },
        ],
      },
    }),
    counterPrice: Property.Number({ displayName: 'Counter Price', description: 'Required for a counter, in dollars.', required: false }),
  },
  async run(context) {
    const p = context.propsValue;
    const counterCents = toCents(p.counterPrice);
    if (p.response === 'counter' && (!counterCents || counterCents < 1)) throw new Error('Enter a Counter Price to counter.');
    const result = await crosslyRequest<RespondResult>({
      token: context.auth.secret_text,
      method: HttpMethod.POST,
      path: `/v1/offers/${segment(p.offer, 'Offer')}/respond`,
      body: { action: p.response, ...(p.response === 'counter' ? { counterCents } : {}) },
    });
    return {
      offer_id: p.offer,
      response: p.response,
      ok: result.ok ?? true,
      status: result.status ?? null,
      price_floor_cents: result.floorCents ?? null,
    };
  },
});
