# Crossly

[Crossly](https://crossly.net) is crosslisting for resellers: list once on eBay, Poshmark, Mercari, Depop, Etsy,
Shopify and more, auto-delist everywhere when it sells, and run inventory, orders and offers from one place.

## Connect

1. In Crossly, open **Settings → API & developers → Personal Access Tokens** and create a personal access token.
2. Give it the scopes your flows need (see the connection help in Activepieces).
3. Paste the token (`crossly_pat_…`) into the Crossly connection.

## Triggers

Webhook-based and instant: enabling a flow registers a signed Crossly webhook, disabling it removes it. Every
delivery is verified (HMAC-SHA256, 5-minute window) and retries of the same event run the flow only once.

New Sale · New Order · Order Ready to Ship · Order Shipped · Order Delivered · Order Cancelled · Order Refunded ·
Return Requested · New Listing · Listing Price Changed · Listing Delisted · Stock Changed · New Offer · Offer Accepted
· Offer Countered · New Buyer Message · Marketplace Disconnected · Automation Failed · **New Event** (any of the 68
Crossly events).

## Actions

Crosspost Listing · Update Listing · Delist Listing · Get Listing · Find Listings · Create Inventory Item · Update
Inventory Item · Set Stock · Get Inventory Item · Find Inventory Items · Get Order · Find Orders · Add Tracking ·
Respond to Offer · List Sales · Custom API Call.

API reference: https://crossly.net/docs
