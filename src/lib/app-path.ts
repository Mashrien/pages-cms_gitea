// Vite includes a trailing slash even for a root deployment.
export const mountPath = import.meta.env.BASE_URL.replace(/\/$/, '')

export function appPath(path: string, mount = mountPath) {
  if (
    !mount ||
    !path.startsWith('/') ||
    path.startsWith('//') ||
    path === mount ||
    path.startsWith(mount + '/') ||
    path.startsWith(mount + '?')
  )
    return path
  return mount + path
}

export function internalPath(path: string, mount = mountPath) {
  if (!mount) return path
  if (path === mount) return '/'
  return path.startsWith(mount + '/') ? path.slice(mount.length) : path
}
