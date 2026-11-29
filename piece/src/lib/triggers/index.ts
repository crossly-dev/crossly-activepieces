import { Property, TriggerStrategy, createTrigger } from '@activepieces/pieces-framework';

import { crosslyAuth } from '../auth';
import { CROSSLY_EVENTS, CrosslyEvent } from '../common/events';
import { eventOutput, handleDelivery, registerWebhook, unregisterWebhook } from '../common/webhook';
import { CrosslyTriggerSpec, TRIGGER_SPECS } from './specs';

function catalogEvent(key: string): CrosslyEvent {
  const event = CROSSLY_EVENTS.find((e) => e.key === key);
  if (!event) throw new Error(`Crossly event ${key} is not in the event catalog`);
  return event;
}

/** A webhook trigger for one Crossly event: registers a webhook on enable, deletes it on disable. */
function eventTrigger(spec: CrosslyTriggerSpec) {
  const event = catalogEvent(spec.event);
  const sample = eventOutput(event.sample);
  return createTrigger({
    auth: crosslyAuth,
    name: spec.name,
    classification: 'READ',
    displayName: spec.displayName,
    description: `Triggers when ${spec.summary}.`,
    aiMetadata: {
      description: `Fires once per Crossly \`${event.key}\` event, when ${spec.summary}. One run per event; retried deliveries of the same event are dropped.`,
    },
    props: {},
    sampleData: sample,
    type: TriggerStrategy.WEBHOOK,
    async onEnable(context) {
      await registerWebhook({
        token: context.auth.secret_text,
        store: context.store,
        webhookUrl: context.webhookUrl,
        events: [event.key],
        label: spec.displayName,
      });
    },
    async onDisable(context) {
      await unregisterWebhook({ token: context.auth.secret_text, store: context.store });
    },
    async run(context) {
      return handleDelivery({ payload: context.payload, store: context.store, events: [event.key] });
    },
    async test() {
      return [sample];
    },
  });
}

export const eventTriggers = TRIGGER_SPECS.map(eventTrigger);

/** Any event in the catalog, chosen in the step: covers every event without a dedicated trigger. */
export const anyEventTrigger = createTrigger({
  auth: crosslyAuth,
  name: 'any_event',
  classification: 'READ',
  displayName: 'New Event',
  description: 'Triggers on any Crossly events you choose, including ones without their own trigger.',
  aiMetadata: {
    description:
      'Fires once per Crossly webhook event of the selected types (all events when none are selected). Use when no dedicated Crossly trigger covers the event.',
  },
  props: {
    events: Property.StaticMultiSelectDropdown({
      displayName: 'Events',
      description: 'The events that start this flow. Leave empty for every event.',
      required: false,
      options: {
        options: CROSSLY_EVENTS.map((e) => ({ label: `${e.group}: ${e.name}`, value: e.key })),
      },
    }),
  },
  sampleData: eventOutput(catalogEvent('sale.detected').sample),
  type: TriggerStrategy.WEBHOOK,
  async onEnable(context) {
    await registerWebhook({
      token: context.auth.secret_text,
      store: context.store,
      webhookUrl: context.webhookUrl,
      events: context.propsValue.events ?? [],
      label: 'New Event',
    });
  },
  async onDisable(context) {
    await unregisterWebhook({ token: context.auth.secret_text, store: context.store });
  },
  async run(context) {
    return handleDelivery({ payload: context.payload, store: context.store, events: context.propsValue.events ?? [] });
  },
  async test(context) {
    const first = context.propsValue.events?.[0] ?? 'sale.detected';
    return [eventOutput(catalogEvent(first).sample)];
  },
});
