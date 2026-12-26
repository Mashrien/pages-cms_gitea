import { genericOAuth } from 'better-auth/plugins'
import type { GiteaRuntimeConfiguration } from '../runtime-config'

export function createGiteaOAuthPlugin({
  baseUrl,
  clientId,
  clientSecret,
}: GiteaRuntimeConfiguration) {
  return genericOAuth({
    config: [
      {
        providerId: 'gitea',
        name: 'Gitea',
        clientId,
        clientSecret,
        pkce: true,
        authorizationUrl: baseUrl + '/login/oauth/authorize',
        tokenUrl: baseUrl + '/login/oauth/access_token',
        scopes: ['read:user', 'read:organization', 'write:repository'],
        async getUserInfo({ accessToken }) {
          if (!accessToken) return null
          const options = {
            headers: { Authorization: 'Bearer ' + accessToken },
            redirect: 'error' as const,
            signal: AbortSignal.timeout(10000),
          }
          const [profile, emails] = await Promise.all(
            ['/user', '/user/emails'].map((endpoint) =>
              fetch(baseUrl + '/api/v1' + endpoint, options),
            ),
          )
          if (!profile.ok || !emails.ok) return null
          const user = await profile.json<{
            id: number
            login: string
            full_name: string
            avatar_url: string
          }>()
          const list =
            await emails.json<
              { verified: boolean; primary: boolean; email: string }[]
            >()
          const primary = list.find(
            (entry: { verified: boolean; primary: boolean }) =>
              entry.verified && entry.primary,
          )
          if (!primary?.email || !user.id) return null
          return {
            id: String(user.id),
            name: user.full_name || user.login,
            email: primary.email,
            emailVerified: true,
            image: user.avatar_url,
          }
        },
      },
    ],
  })
}
