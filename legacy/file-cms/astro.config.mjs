import { defineConfig } from 'astro/config'
import react from '@astrojs/react'
import node from '@astrojs/node'
import { fileURLToPath } from 'node:url'
import { projectRoot } from '../shared/filesystem/paths.mjs'

export default defineConfig({
  root: fileURLToPath(new URL('../../', import.meta.url)),
  srcDir: './src/admin/src',
  publicDir: './src/admin/public',
  outDir: './src/admin/dist',
  cacheDir: './.cache/admin',
  output: 'server',
  adapter: node({ mode: 'standalone' }),
  integrations: [react()],
  server: { host: '0.0.0.0', port: 4321 },
  vite: { define: { __RY_PROJECT_ROOT__: JSON.stringify(projectRoot) }, server: { strictPort: true, watch: { ignored: ['**/.cache/**', '**/dist/**', '**/.generated/**'] } } }
})
