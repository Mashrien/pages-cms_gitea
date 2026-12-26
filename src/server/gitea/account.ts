import { createOAuthAccountReader } from '../auth/oauth-account'
import type { RefreshOAuthToken } from '../auth/oauth-account'
import type { Database } from '../db/client'
import {
  GiteaCredentialError,
  GITEA_RECONNECT_REQUIRED,
  GITEA_REFRESH_FAILED,
} from '#/shared/gitea-auth-error'

export function createGiteaAccountReader(
  database: Database,
  secret: string,
  source: string,
  refresh: RefreshOAuthToken,
) {
  return createOAuthAccountReader(database, secret, {
    source,
    providerId: 'gitea',
    providerName: 'Gitea',
    refresh,
    errors: {
      reconnectRequired: () =>
        new GiteaCredentialError(GITEA_RECONNECT_REQUIRED),
      refreshFailed: () => new GiteaCredentialError(GITEA_REFRESH_FAILED),
    },
  })
}
