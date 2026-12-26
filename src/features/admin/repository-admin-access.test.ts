import { expect, it, vi } from 'vitest'
import { Route } from '#/routes/github.$owner.$repo.$branch.configuration'
import { repositoryQueryOptions } from '#/client/queries/repository'
import { configurationEditorQueryOptions } from '#/client/queries/content'

vi.mock('#/features/editor/editor-component-loaders', () => ({
  loadCodeEditor: async () => undefined,
}))

it('checks configuration access in the same forge that admitted the project', async () => {
  const loader = Route.options.loader
  if (typeof loader !== 'function')
    throw new Error('Missing configuration loader')
  const params = { owner: 'user', repo: 'blog', branch: 'main' }
  const source = 'https://git.example.org'
  const repositoryIdentity = { repoId: '12', source, repositorySource: source }
  const coordinates = { ...params, ...repositoryIdentity }
  const ensureQueryData = vi.fn().mockResolvedValue({ canViewGitHub: true })
  await loader({
    params,
    context: { queryClient: { ensureQueryData }, repositoryIdentity },
  } as unknown as Parameters<typeof loader>[0])
  expect(ensureQueryData.mock.calls.map(([q]) => q.queryKey)).toEqual([
    repositoryQueryOptions(coordinates).queryKey,
    configurationEditorQueryOptions(coordinates).queryKey,
  ])
})
