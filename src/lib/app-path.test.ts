import { it, expect } from 'vitest'
import { appPath, internalPath } from './app-path'

it('mounts URLs once and preserves the query and fragment', () => {
  const base = '/cmseditor'
  const path = '/api/session?next=%2Fposts#test'
  expect(appPath(path, base)).toBe(base + path)
  expect(appPath(base + path, base)).toBe(base + path)
  expect(internalPath(base + path, base)).toBe(path)
  expect(internalPath('/cmseditor-other', base)).toBe('/cmseditor-other')
  expect(appPath('https://git.example.org/', base)).toBe(
    'https://git.example.org/',
  )
  expect(appPath('/', base)).toBe('/cmseditor/')
  expect(appPath(path, '')).toBe(path)
})
