import { createAction } from '@activepieces/pieces-framework';

import { crosslyAuth } from '../auth';
import { crosslyListAll } from '../common/client';
import { flattenRows } from '../common/flatten';
import { maxResultsProp } from '../common/props';
import { maxResults } from '../common/values';

export const findSalesAction = createAction({
  auth: crosslyAuth,
  name: 'list_sales',
  classification: 'SEARCH',
  displayName: 'List Sales',
  description: 'Lists your most recent sales with price, fees, cost and net profit.',
  audience: 'both',
  aiMetadata: {
    description:
      'Return recent Crossly sale records (the accounting log of what sold, where and for how much, with fees and net profit), newest first. For live notification of each sale use the New Sale trigger.',
    idempotent: true,
  },
  props: {
    max: maxResultsProp(),
  },
  async run(context) {
    const rows = await crosslyListAll<Record<string, unknown>>({
      token: context.auth.secret_text,
      path: '/v1/sales',
      max: maxResults(context.propsValue.max),
    });
    return flattenRows(rows);
  },
});
