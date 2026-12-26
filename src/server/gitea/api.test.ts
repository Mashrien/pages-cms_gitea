import { expect, it, vi } from 'vitest'
import { createGiteaApi } from './api'
import { createRepositoryProviderRegistry } from '../repository/registry'
import { GiteaCredentialError } from '#/shared/gitea-auth-error'

const source = 'https://git.example.org/subfolder'
const repo = {
  id: 12,
  owner: { id: 1, login: 'author' },
  name: 'blog',
  default_branch: 'main',
  private: true,
}
const input = {
  owner: 'author',
  repo: 'blog',
  branch: 'main',
  path: 'posts/foo.md',
  content: 'YQ==',
  message: 'save',
}

it('checks direct write permission and refuses a replaced repository before mutation', async () => {
  const fetcher = vi.fn(async () => Response.json(repo))
  const api = createGiteaApi(source, 'fixture', { id: 12 }, fetcher)
  expect((await api.getRepository('author', 'blog')).canPush).toBe(false)
  const stale = createGiteaApi(source, 'fixture', { id: 11 }, fetcher)
  await expect(stale.putFile(input)).rejects.toMatchObject({ status: 409 })
  expect(fetcher).toHaveBeenCalledTimes(2)
})
it('prevents path traversal and never follows API redirects with credentials', async () => {
  const fetcher = vi
    .fn<typeof fetch>()
    .mockResolvedValue(Response.redirect('https://other.example.org'))
  const api = createGiteaApi(source, 'fixture', undefined, fetcher)
  await expect(
    api.getFile('author', 'blog', '../secrets', 'main'),
  ).rejects.toThrow()
  expect(fetcher).not.toHaveBeenCalled()
  await expect(
    api.getFile('author', 'blog', 'posts/Hello #1.md', 'draft/one'),
  ).rejects.toMatchObject({ status: 302 })
  expect(fetcher).toHaveBeenCalledWith(
    source +
      '/api/v1/repos/author/blog/contents/posts/Hello%20%231.md?ref=draft%2Fone',
    expect.objectContaining({ redirect: 'error' }),
  )
})
it('distinguishes a missing media folder from invalid credentials', async () => {
  const fetcher = vi
    .fn<typeof fetch>()
    .mockResolvedValueOnce(new Response(null, { status: 404 }))
    .mockResolvedValueOnce(new Response(null, { status: 401 }))
  const api = createGiteaApi(source, 'fixture', undefined, fetcher)
  expect(
    await api.getMediaDirectory('author', 'blog', 'main', 'uploads'),
  ).toEqual([])
  await expect(
    api.getMediaDirectory('author', 'blog', 'main', 'uploads'),
  ).rejects.toBeInstanceOf(GiteaCredentialError)
})
it('does not hand unknown sources a credential', () => {
  const createApi = vi.fn()
  const registry = createRepositoryProviderRegistry([{ source, createApi }])
  expect(() =>
    registry.create('https://other.example.org', 'fixture'),
  ).toThrow()
  expect(createApi).not.toHaveBeenCalled()
})
