export const GITEA_RECONNECT_REQUIRED = 'gitea_reconnect_required'
export const GITEA_REFRESH_FAILED = 'gitea_refresh_failed'

export class GiteaCredentialError extends Error {
  readonly code: typeof GITEA_RECONNECT_REQUIRED | typeof GITEA_REFRESH_FAILED

  constructor(code: GiteaCredentialError['code']) {
    super(
      code === GITEA_RECONNECT_REQUIRED
        ? 'Gitea credentials have expired. Reconnect Gitea.'
        : 'We couldn’t refresh your Gitea connection. Try again. If the problem persists, reconnect Gitea.',
    )
    this.code = code
  }
}
