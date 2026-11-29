import { HttpMethod } from '@activepieces/pieces-common';
import { PieceAuth } from '@activepieces/pieces-framework';

import { crosslyRequest } from './common/client';

type CrosslyMe = { userId?: string; email?: string; displayName?: string; scopes?: string[] };

export const crosslyAuth = PieceAuth.SecretText({
  displayName: 'Personal Access Token',
  description: `To connect your Crossly store:

1. Sign in at [crossly.net](https://crossly.net) and open **Settings → API & webhooks**.
2. Under **Personal access tokens**, click **Create token** and give it a name like "Activepieces".
3. Choose the scopes your flows need. For every action and trigger in this piece: \`inventory:read\`, \`inventory:write\`, \`listings:read\`, \`listings:write\`, \`orders:read\`, \`orders:write\`, \`sales:read\`, \`accounts:read\`, \`inbox:read\`, \`inbox:write\` and \`webhooks:write\`.
4. Copy the token (it starts with \`crossly_pat_\`; it is shown once) and paste it below.

Use a **test** token from your [Crossly sandbox](https://crossly.net/docs/api-sandbox) to build a flow without touching your real store.`,
  required: true,
  validate: async ({ auth }) => {
    try {
      await crosslyRequest<CrosslyMe>({ token: auth, method: HttpMethod.GET, path: '/v1/me' });
      return { valid: true };
    } catch (error) {
      return { valid: false, error: error instanceof Error ? error.message : 'Invalid personal access token.' };
    }
  },
  getConnectionIdentifier: async ({ auth }) => {
    try {
      const me = await crosslyRequest<CrosslyMe>({ token: auth, method: HttpMethod.GET, path: '/v1/me' });
      return me.displayName || me.email || undefined;
    } catch {
      return undefined;
    }
  },
});
