import type { RepositoryBinding } from '../repository/provider'
import { createGiteaApi } from './api'

export function createGiteaProvider({ baseUrl }: { baseUrl: string }) {
  return {
    source: baseUrl,
    createApi: (token: string, binding?: RepositoryBinding) =>
      createGiteaApi(baseUrl, token, binding),
  }
}
