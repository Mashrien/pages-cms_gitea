import type {
  RepositoryBinding,
  RepositoryProviderDefinition,
} from './provider'

export function createRepositoryProviderRegistry(
  providers: RepositoryProviderDefinition[],
) {
  const registry = new Map(providers.map((p) => [p.source, p]))
  if (registry.size !== providers.length)
    throw new Error('Duplicate repository source')
  return {
    create(source: string, token: string, binding?: RepositoryBinding) {
      const provider = registry.get(source)
      if (!provider) throw new Error('Unknown repository source')
      return provider.createApi(token, binding)
    },
  }
}
