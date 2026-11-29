import { createCustomApiCallAction } from '@activepieces/pieces-common';
import { PieceCategory, createPiece } from '@activepieces/pieces-framework';

import { addTrackingAction } from './lib/actions/add-tracking';
import { createInventoryItemAction } from './lib/actions/create-inventory-item';
import { crosspostListingAction } from './lib/actions/crosspost-listing';
import { delistListingAction } from './lib/actions/delist-listing';
import { findInventoryItemsAction } from './lib/actions/find-inventory-items';
import { findListingsAction } from './lib/actions/find-listings';
import { findOrdersAction } from './lib/actions/find-orders';
import { findSalesAction } from './lib/actions/find-sales';
import { getInventoryItemAction } from './lib/actions/get-inventory-item';
import { getListingAction } from './lib/actions/get-listing';
import { getOrderAction } from './lib/actions/get-order';
import { respondToOfferAction } from './lib/actions/respond-to-offer';
import { setStockAction } from './lib/actions/set-stock';
import { updateInventoryItemAction } from './lib/actions/update-inventory-item';
import { updateListingAction } from './lib/actions/update-listing';
import { crosslyAuth } from './lib/auth';
import { CROSSLY_API_BASE } from './lib/common/client';
import { anyEventTrigger, eventTriggers } from './lib/triggers';

export const crossly = createPiece({
  displayName: 'Crossly',
  description:
    'Crosslisting for resellers: list once on eBay, Poshmark, Mercari, Depop, Etsy, Shopify and more, auto-delist when it sells, and run inventory, orders and offers from one place.',
  auth: crosslyAuth,
  minimumSupportedRelease: '0.88.2',
  // A piece merged into activepieces/activepieces moves this to https://cdn.activepieces.com/pieces/crossly.png.
  logoUrl: 'https://crossly.net/logo.png',
  categories: [PieceCategory.COMMERCE],
  authors: ['crossly-dev'],
  actions: [
    crosspostListingAction,
    updateListingAction,
    delistListingAction,
    getListingAction,
    findListingsAction,
    createInventoryItemAction,
    updateInventoryItemAction,
    setStockAction,
    getInventoryItemAction,
    findInventoryItemsAction,
    getOrderAction,
    findOrdersAction,
    addTrackingAction,
    respondToOfferAction,
    findSalesAction,
    createCustomApiCallAction({
      auth: crosslyAuth,
      baseUrl: () => CROSSLY_API_BASE,
      authMapping: async (auth) => ({ Authorization: `Bearer ${auth.secret_text}` }),
      props: {
        url: {
          description: `A path such as /v1/inventory, relative to ${CROSSLY_API_BASE}. Every endpoint is in the API reference at https://crossly.net/docs/ref-crossly-seller-api.`,
        },
      },
    }),
  ],
  triggers: [...eventTriggers, anyEventTrigger],
});
