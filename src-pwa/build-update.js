import { readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { startupPages } from './update-settings.js'

export const updateFile = 'pwa-update.json'
export const buildId = String(Date.now())

export function configurePrecache (options, production) {
  options.globPatterns = ['index.html']
  if (!production) return

  // Vite generates a manifest in this location. Keep only the static JS and CSS needed to start.
  const file = join(options.globDirectory, updateFile)
  const manifest = JSON.parse(readFileSync(file, 'utf8'))
  const files = new Set()
  const visited = new Set()

  function addChunk (key) {
    if (visited.has(key)) return
    visited.add(key)
    const chunk = manifest[key]
    if (!chunk) throw new Error(`Startup chunk not found in the Vite manifest: ${key}`)
    files.add(chunk.file)
    for (const css of chunk.css || []) files.add(css)
    for (const dependency of chunk.imports || []) addChunk(dependency)
  }

  for (const key of Object.keys(manifest)) {
    if (manifest[key].isEntry) addChunk(key)
  }
  startupPages.forEach(addChunk)
  writeFileSync(file, JSON.stringify({ build: buildId, files: [...files] }))
  options.globPatterns.push(updateFile)
}
