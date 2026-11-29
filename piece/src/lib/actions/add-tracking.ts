import { HttpMethod } from '@activepieces/pieces-common';
import { Property, createAction } from '@activepieces/pieces-framework';

import { crosslyAuth } from '../auth';
import { crosslyRequest, idempotencyKeyFor, segment } from '../common/client';
import { orderDropdown } from '../common/props';

export const addTrackingAction = createAction({
  auth: crosslyAuth,
  name: 'add_tracking',
  classification: 'WRITE',
  displayName: 'Add Tracking',
  description: 'Adds a tracking number to an order and sends it to the marketplace the order came from.',
  audience: 'both',
  aiMetadata: {
    description:
      "Submit a carrier and tracking number for one Crossly order; Crossly pushes it to the order's marketplace and marks the order shipped. Use after buying a label elsewhere. Submitting the same tracking again is harmless.",
    idempotent: true,
  },
  props: {
    order: orderDropdown(true),
    carrier: Property.StaticDropdown({
      displayName: 'Carrier',
      required: true,
      options: {
        options: [
          { label: 'USPS', value: 'usps' },
          { label: 'UPS', value: 'ups' },
          { label: 'FedEx', value: 'fedex' },
          { label: 'DHL', value: 'dhl' },
          { label: 'Canada Post', value: 'canada_post' },
          { label: 'Royal Mail', value: 'royal_mail' },
          { label: 'Australia Post', value: 'australia_post' },
          { label: 'Other', value: 'other' },
        ],
      },
    }),
    trackingNumber: Property.ShortText({ displayName: 'Tracking Number', required: true }),
    labelCost: Property.Number({ displayName: 'Label Cost', description: 'What the label cost, in dollars (for net profit).', required: false }),
  },
  async run(context) {
    const p = context.propsValue;
    const trackingNumber = p.trackingNumber.replace(/\s+/g, '');
    if (!trackingNumber) throw new Error('Tracking Number is required.');
    const result = await crosslyRequest<{ jobId?: string }>({
      token: context.auth.secret_text,
      method: HttpMethod.POST,
      path: `/v1/orders/${segment(p.order, 'Order')}/tracking`,
      idempotencyKey: idempotencyKeyFor(context.run.id, context.step.name),
      body: { carrier: p.carrier, trackingNumber, ...(typeof p.labelCost === 'number' ? { labelCost: p.labelCost } : {}) },
    });
    return { order_id: p.order, carrier: p.carrier, tracking_number: trackingNumber, job_id: result.jobId ?? null };
  },
});
