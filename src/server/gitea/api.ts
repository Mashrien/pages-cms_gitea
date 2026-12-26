import { RepositoryProviderError } from '../repository/provider'
import type {
  RepositoryApi,
  RepositoryBinding,
  RepositoryDirectoryEntry,
} from '../repository/provider'
import {
  GiteaCredentialError,
  GITEA_RECONNECT_REQUIRED,
} from '#/shared/gitea-auth-error'
import { HISTORY_PAGE_SIZE, historyPage } from '#/lib/file-history'
import { normalizeGitPath } from '#/shared/git-path'
import type { RepositoryListItem } from '../repository/repositories'

type Repo = {
  id: number
  owner: { id: number; login: string }
  name: string
  private: boolean
  default_branch: string
  updated_at: string
  permissions?: { push?: boolean }
  archived?: boolean
  mirror?: boolean
}
type Item = {
  type: string
  path: string
  name: string
  sha: string
  content?: string
  size: number
}
type Commit = {
  sha: string
  html_url: string
  author?: { login: string }
  commit: { message: string; author: { name: string; date: string } }
}
type Change = {
  operation: 'create' | 'delete' | 'update'
  path: string
  sha?: string
  content?: string
}
type Write = {
  owner: string
  repo: string
  branch: string
  message: string
  committer?: { name: string; email: string }
}
export interface GiteaApi extends RepositoryApi {
  listAccounts: () => Promise<{ login: string; type: 'user' | 'org' }[]>
  listRepositories: (input: {
    owner: string
    keyword: string
    type: 'user' | 'org'
  }) => Promise<RepositoryListItem[]>
}
function segment(s: string) {
  if (!s || s === '.' || s === '..' || s.includes('/') || s.includes('\\'))
    throw new Error('Invalid Gitea path segment')
  return encodeURIComponent(s)
}
function pathOf(path: string) {
  if (normalizeGitPath(path) !== path) throw new Error('Invalid Git path')
  return path.split('/').map(segment).join('/')
}
function canPush(r: Repo) {
  return r.permissions?.push === true && !r.archived && !r.mirror
}
const missing = (e: unknown) =>
  e instanceof RepositoryProviderError && e.status === 404
function bytes(content: string) {
  return Uint8Array.from(atob(content), (c) => c.charCodeAt(0))
}
function encode(value: string) {
  return btoa(
    Array.from(new TextEncoder().encode(value), (b) =>
      String.fromCharCode(b),
    ).join(''),
  )
}
function metadata(v: Item): RepositoryDirectoryEntry {
  return {
    type: v.type === 'dir' ? 'dir' : 'file',
    name: v.name,
    path: v.path,
    sha: v.sha,
    content: null,
    size: v.size,
    downloadUrl: null,
  }
}
export function createGiteaApi(
  source: string,
  token: string,
  binding?: RepositoryBinding,
  fetcher: typeof fetch = fetch,
): GiteaApi {
  if (!token.trim()) throw new Error('Missing Gitea credential')
  async function request<T>(
    path: string,
    method = 'GET',
    data?: unknown,
  ): Promise<T> {
    const res = await fetcher(source + '/api/v1' + path, {
      method,
      redirect: 'error',
      signal: AbortSignal.timeout(30000),
      headers: {
        Authorization: 'Bearer ' + token,
        Accept: 'application/json',
        'Content-Type': 'application/json',
      },
      body: data ? JSON.stringify(data) : undefined,
    })
    if (!res.ok) {
      await res.body?.cancel()
      if (res.status === 401)
        throw new GiteaCredentialError(GITEA_RECONNECT_REQUIRED)
      throw new RepositoryProviderError(
        'Gitea request failed (' + res.status + ')',
        res.status,
        res.headers.get('retry-after') ?? undefined,
      )
    }
    const body = await res.text()
    return JSON.parse(body || 'null')
  }
  async function pages<T>(path: string) {
    const all: T[] = []
    for (let page = 1; page <= 1000; page++) {
      const items = await request<T[]>(path + '?limit=50&page=' + page)
      if (!items.length) return all
      all.push(...items)
    }
    throw new Error('Gitea pagination limit reached')
  }
  const root = (owner: string, repo: string) =>
    '/repos/' + segment(owner) + '/' + segment(repo)
  async function repository(o: string, r: string) {
    const v = await request<Repo>(root(o, r))
    if (binding && v.id !== binding.id)
      throw new RepositoryProviderError('Repository identity changed', 409)
    return v
  }
  async function contents(o: string, r: string, ref: string, path: string) {
    return request<Item | Item[]>(
      root(o, r) +
        '/contents' +
        (path ? '/' + pathOf(path) : '') +
        '?ref=' +
        encodeURIComponent(ref),
    )
  }
  async function read(o: string, r: string, ref: string, path: string) {
    const v = await contents(o, r, ref, path)
    if (Array.isArray(v) || v.type !== 'file')
      throw new RepositoryProviderError('Expected a file', 404)
    if (typeof v.content !== 'string') {
      const blob = await request<{ content: string }>(
        root(o, r) + '/git/blobs/' + segment(v.sha),
      )
      return { ...v, content: blob.content }
    }
    return { ...v, content: v.content }
  }
  async function directory(o: string, r: string, ref: string, path: string) {
    const v = await contents(o, r, ref, path)
    if (!Array.isArray(v))
      throw new RepositoryProviderError('Expected a directory', 404)
    return v.filter((i) => i.type === 'dir' || i.type === 'file').map(metadata)
  }
  async function mutate(input: Write, files: Change[]) {
    for (const f of files) pathOf(f.path)
    if (binding) await repository(input.owner, input.repo)
    const { branch, message, committer } = input
    const result = await request<{
      commit: {
        sha: string
        parents: { sha: string }[]
        committer?: { date: string }
      }
      files: (Item | null)[]
    }>(root(input.owner, input.repo) + '/contents', 'POST', {
      branch,
      message,
      committer,
      files,
    })
    return {
      commitSha: result.commit.sha,
      parentCommitSha: result.commit.parents.at(0)?.sha,
      commitTimestamp: result.commit.committer?.date,
    }
  }
  const api: GiteaApi = {
    source,
    async listAccounts() {
      const user = await request<{ login: string }>('/user')
      const orgs = await pages<{ username: string; name: string }>('/user/orgs')
      return [
        { login: user.login, type: 'user' },
        ...orgs.map((v) => ({
          login: v.username || v.name,
          type: 'org' as const,
        })),
      ]
    },
    async listRepositories({ owner, keyword }) {
      return (await pages<Repo>('/user/repos'))
        .filter(
          (r) =>
            r.owner.login.toLowerCase() === owner.toLowerCase() &&
            r.name.toLowerCase().includes(keyword.toLowerCase()),
        )
        .map((r) => ({
          source,
          id: r.id,
          name: r.name,
          owner: r.owner.login,
          ownerId: r.owner.id,
          private: r.private,
          defaultBranch: r.default_branch,
          updatedAt: r.updated_at,
          canPush: canPush(r),
        }))
    },
    async getRepository(o, r) {
      const v = await repository(o, r)
      return {
        id: v.id,
        ownerId: v.owner.id,
        owner: v.owner.login,
        repo: v.name,
        defaultBranch: v.default_branch,
        private: v.private,
        canPush: canPush(v),
      }
    },
    async listBranches(o, r) {
      return (await pages<{ name: string }>(root(o, r) + '/branches')).map(
        (v) => v.name,
      )
    },
    async createBranch(o, r, branch, from) {
      const v = await request<{ commit: { id: string } }>(
        root(o, r) + '/branches',
        'POST',
        { new_branch_name: branch, old_ref_name: from },
      )
      return { branch, sha: v.commit.id }
    },
    async getRefSha(o, r, ref) {
      if (/^[0-9a-f]{40}$/i.test(ref)) return ref
      return (
        await request<{ sha: string }>(
          root(o, r) + '/git/commits/' + pathOf(ref).replaceAll('/', '%2F'),
        )
      ).sha
    },
    async getFile(o, r, path, ref) {
      const { content, sha } = await read(o, r, ref, path)
      return { sha, content }
    },
    async getFileResponse(o, r, path, ref, etag) {
      const { content, sha } = await read(o, r, ref, path)
      const tag = '"' + sha + '"'
      return etag === tag
        ? new Response(null, { status: 304 })
        : new Response(bytes(content), { headers: { etag: tag } })
    },
    async getFiles(o, r, ref, paths, includeContent = true) {
      const result: RepositoryDirectoryEntry[] = []
      for (let i = 0; i < paths.length; i += 6) {
        const batch = await Promise.all(
          paths.slice(i, i + 6).map(async (path) => {
            try {
              const item = await read(o, r, ref, path)
              return {
                ...metadata(item),
                content: includeContent
                  ? new TextDecoder().decode(bytes(item.content))
                  : null,
              }
            } catch (e) {
              if (!missing(e)) throw e
              return null
            }
          }),
        )
        for (const entry of batch) if (entry) result.push(entry)
      }
      return result
    },
    async getDirectory(o, r, ref, path, node) {
      const items = await directory(o, r, ref, path)
      const files = await api.getFiles(
        o,
        r,
        ref,
        items.flatMap((i) =>
          i.type === 'file' ? [i.path] : node ? [i.path + '/' + node] : [],
        ),
        true,
      )
      return [...items.filter((i) => i.type === 'dir'), ...files]
    },
    async getMediaDirectory(o, r, ref, path) {
      try {
        return await directory(o, r, ref, path)
      } catch (e) {
        if (missing(e)) return []
        throw e
      }
    },
    async putFile(input) {
      const v = await mutate(input, [
        {
          operation: input.sha ? 'update' : 'create',
          path: input.path,
          sha: input.sha,
          content: input.content,
        },
      ])
      const { sha } = await read(
        input.owner,
        input.repo,
        v.commitSha,
        input.path,
      )
      return { ...v, sha, path: input.path }
    },
    async deleteFile(input) {
      return mutate(input, [
        { operation: 'delete', path: input.path, sha: input.sha },
      ])
    },
    supportsRenameWithEdit: true,
    async renameFile(input) {
      const { owner, repo, branch, path, newPath } = input
      const head = await api.getRefSha(owner, repo, branch)
      if (input.expectedHead && input.expectedHead !== head)
        throw new RepositoryProviderError('Branch changed', 409)
      const changes: Change[] = []
      for (const m of input.moves ?? [input]) {
        const old = await read(owner, repo, head, m.path)
        if (old.sha !== m.sha)
          throw new RepositoryProviderError('File changed', 409)
        changes.push(
          { operation: 'delete', path: m.path, sha: m.sha },
          {
            operation: 'create',
            path: m.newPath,
            content:
              m.path === path && input.source !== undefined
                ? encode(input.source)
                : old.content,
          },
        )
      }
      const v = await mutate(input, changes)
      const { sha } = await read(owner, repo, v.commitSha, newPath)
      return {
        ...v,
        path,
        newPath,
        sha,
        parentCommitSha: v.parentCommitSha ?? head,
      }
    },
    async listFileCommits(o, r, branch, path, page) {
      const params = new URLSearchParams({
        sha: branch,
        path,
        page: String(historyPage(page)),
        limit: String(HISTORY_PAGE_SIZE),
      })
      return (await request<Commit[]>(root(o, r) + '/commits?' + params)).map(
        (v) => ({
          sha: v.sha,
          url: v.html_url,
          message: v.commit.message,
          authorName: v.commit.author.name,
          authorLogin: v.author?.login ?? null,
          authoredAt: v.commit.author.date,
        }),
      )
    },
    async dispatchWorkflow({ owner, repo, workflow, ref, inputs }) {
      await request(
        root(owner, repo) +
          '/actions/workflows/' +
          segment(workflow) +
          '/dispatches',
        'POST',
        { ref, inputs },
      )
      return null
    },
    async getWorkflowRun(o, r, id) {
      const v = await request<{
        id: number
        status: string
        conclusion: string | null
        html_url: string
        created_at: string
        updated_at: string
      }>(root(o, r) + '/actions/runs/' + id)
      return {
        id: v.id,
        status: v.status,
        conclusion: v.conclusion,
        htmlUrl: v.html_url,
        createdAt: v.created_at,
        updatedAt: v.updated_at,
      }
    },
    async cancelWorkflowRun(o, r, id) {
      await request(root(o, r) + '/actions/runs/' + id + '/cancel', 'POST')
    },
  }
  return api
}
