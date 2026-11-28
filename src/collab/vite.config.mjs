import path from 'node:path'
import { projectRoot } from '../core/filesystem/paths.mjs'
export default {
  root: path.join(projectRoot, 'src/collab/ui'),
  esbuild: { jsx: 'automatic' },
  build: {
    outDir: path.join(projectRoot, 'dist-collab'),
    emptyOutDir: true,
  },
}
