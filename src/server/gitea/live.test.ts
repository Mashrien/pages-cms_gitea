import { expect, it } from 'vitest'
import { createGiteaApi } from './api'
// Opt in only against a disposable editor/blog fixture on loopback.
it.skipIf(!process.env.GITEA_FIXTURE_TOKEN)(
  'round-trips a revision, history, media and a rename on Gitea',
  async () => {
    const api = createGiteaApi(
      'http://127.0.0.1:18765',
      process.env.GITEA_FIXTURE_TOKEN!,
    )
    const owner = 'editor',
      repo = 'blog',
      branch = 'main',
      message = 'test'
    const path = 'posts/' + crypto.randomUUID() + '.md'
    const input = { owner, repo, branch, message, path }
    expect(await api.listAccounts()).toContainEqual({
      login: owner,
      type: 'user',
    })
    expect(
      await api.listRepositories({ owner, type: 'user', keyword: 'blo' }),
    ).toHaveLength(1)
    expect((await api.getRepository(owner, repo)).canPush).toBe(true)
    expect(await api.listBranches(owner, repo)).toContain(branch)
    const head = await api.getRefSha(owner, repo, branch)
    const testBranch = 'test/' + crypto.randomUUID()
    const created = await api.createBranch(owner, repo, testBranch, branch)
    expect(created.sha).toBe(head)
    expect(await api.getRefSha(owner, repo, testBranch)).toBe(head)
    const file = await api.putFile({ ...input, content: btoa('one') })
    expect(file.parentCommitSha).toBe(head)
    expect(
      (await api.getDirectory(owner, repo, branch, 'posts')).some(
        (v) => v.content === 'one',
      ),
    ).toBe(true)
    const updated = await api.putFile({
      ...input,
      sha: file.sha,
      content: btoa('two'),
    })
    await expect(
      api.putFile({ ...input, sha: file.sha, content: btoa('stale') }),
    ).rejects.toThrow()
    expect((await api.getFile(owner, repo, path, file.commitSha)).content).toBe(
      btoa('one'),
    )
    expect(
      (await api.listFileCommits(owner, repo, branch, path)).length,
    ).toBeGreaterThanOrEqual(2)
    const newPath = path + '-new.md'
    const moved = await api.renameFile({
      ...input,
      newPath,
      sha: updated.sha,
      source: 'café',
    })
    expect(
      await (await api.getFileResponse!(owner, repo, newPath, branch)).text(),
    ).toBe('café')
    await api.deleteFile({ ...input, path: newPath, sha: moved.sha })
    await expect(
      api.getFile(owner, repo, newPath, branch),
    ).rejects.toMatchObject({ status: 404 })
  },
  30000,
)
