import { createGitHubApi } from './api'
import { DEFAULT_REPOSITORY_SOURCE } from '../repository/provider'
import type { RepositoryBinding } from '../repository/provider'

export function createGitHubProvider(options: {
  repositoryTtlMs: number
  branchHeadTtlMs: number
}) {
  return {
    source: DEFAULT_REPOSITORY_SOURCE,
    createApi: (token: string, binding?: RepositoryBinding) =>
      createGitHubApi(
        token,
        fetch,
        options.repositoryTtlMs,
        options.branchHeadTtlMs,
        binding,
      ),
  }
}
