/**
 * One dedicated trigger per seller event. `name` is permanent once published (flows store it): never rename or
 * remove an entry, only add new ones at the end. scripts/generate-events.mjs refuses to regenerate the event catalog
 * if an event listed here disappears from it.
 */
export type CrosslyTriggerSpec = { name: string; event: string; displayName: string; summary: string };

export const TRIGGER_SPECS: CrosslyTriggerSpec[] = [
  { name: 'new_sale', event: 'sale.detected', displayName: 'New Sale', summary: 'a sale is detected on any marketplace, the moment Crossly sees it' },
  { name: 'new_order', event: 'order.created', displayName: 'New Order', summary: 'an order is created from a sale' },
  { name: 'order_ready_to_ship', event: 'order.address_available', displayName: 'Order Ready to Ship', summary: "the buyer's shipping address arrives for an order (name, address and phone), so it can be shipped" },
  { name: 'order_shipped', event: 'order.shipped', displayName: 'Order Shipped', summary: "an order ships: marked shipped, or the carrier's first scan. Once per order" },
  { name: 'order_delivered', event: 'order.delivered', displayName: 'Order Delivered', summary: "the carrier reports an order's package delivered" },
  { name: 'order_cancelled', event: 'order.cancelled', displayName: 'Order Cancelled', summary: 'an order is cancelled before it ships' },
  { name: 'order_refunded', event: 'order.refunded', displayName: 'Order Refunded', summary: 'an order is refunded, in full or in part' },
  { name: 'return_requested', event: 'return.requested', displayName: 'Return Requested', summary: 'a buyer asks to return an order, with their reason, note and photos' },
  { name: 'new_listing', event: 'listing.created', displayName: 'New Listing', summary: 'a listing goes live on a marketplace' },
  { name: 'listing_price_changed', event: 'listing.price_changed', displayName: 'Listing Price Changed', summary: "a listing's price changes, from any path: the editor, a repricer, the API or a bulk edit" },
  { name: 'listing_delisted', event: 'listing.delisted', displayName: 'Listing Delisted', summary: 'a listing comes down from a marketplace, on request or because the marketplace reports it gone' },
  { name: 'stock_changed', event: 'inventory.quantity_changed', displayName: 'Stock Changed', summary: "an inventory item's stock changes, from any path: a sale, a cancellation, a return, an edit or the API" },
  { name: 'new_offer', event: 'offer.received', displayName: 'New Offer', summary: 'a buyer makes an offer on any marketplace' },
  { name: 'offer_accepted', event: 'offer.accepted', displayName: 'Offer Accepted', summary: 'an offer is accepted, by you or an auto-respond rule' },
  { name: 'offer_countered', event: 'offer.countered', displayName: 'Offer Countered', summary: 'an offer is countered, by you or an auto-respond rule' },
  { name: 'new_message', event: 'message.received', displayName: 'New Buyer Message', summary: 'a buyer sends you a message on any marketplace' },
  { name: 'connection_lost', event: 'connection.disconnected', displayName: 'Marketplace Disconnected', summary: 'a marketplace connection stops working and syncing for it pauses until you reconnect' },
  { name: 'automation_failed', event: 'automation.failed', displayName: 'Automation Failed', summary: 'one of your Crossly automations fails a run' },
];
