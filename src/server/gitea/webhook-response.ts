import type { RequestServices } from '../context'
import { verifyGitHubWebhookSignature } from '../github/webhook'
import { readLimitedBody, RequestTooLarge } from '../request-body'
import { findRepositoryIdentityByExternalId } from '../access/repository-identity'
import { executeAtomic } from '../db/core'
import { staleDirectoryCache } from '../cache/directory'

export async function giteaWebhookResponse(
  request: Request,
  services: RequestServices,
) {
  const config = services.configuration.gitea
  if (!config?.webhookSecret) return new Response(null, { status: 503 })
  let raw: string
  try {
    raw = new TextDecoder().decode(await readLimitedBody(request, 10000000))
  } catch (e) {
    if (e instanceof RequestTooLarge) return new Response(null, { status: 413 })
    throw e
  }
  if (
    !(await verifyGitHubWebhookSignature(
      config.webhookSecret,
      raw,
      'sha256=' + request.headers.get('x-gitea-signature'),
    ))
  )
    return new Response(null, { status: 401 })
  if (request.headers.get('x-gitea-event') === 'push') {
    const data = JSON.parse(raw)
    const db = services.cacheDatabase
    const source = config.baseUrl
    if (
      typeof data.ref === 'string' &&
      data.ref.startsWith('refs/heads/') &&
      data.repository?.id
    ) {
      const repo = await findRepositoryIdentityByExternalId(
        db,
        String(data.repository.id),
        source,
      )
      if (repo) {
        const branch = data.ref.slice(11)
        await executeAtomic(
          db,
          ['config', 'cache_file', 'cache_file_meta'].map((t) => ({
            sql:
              'DELETE FROM ' +
              t +
              ' WHERE source = ? AND repository_id = ? AND branch = ?',
            args: [source, repo.id, branch],
          })),
        )
        await staleDirectoryCache(
          db,
          repo.owner,
          repo.repo,
          branch,
          undefined,
          undefined,
          source,
          repo.id,
        )
      }
    }
  }
  return new Response(null, { status: 204 })
}
