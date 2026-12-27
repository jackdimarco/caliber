import { readFileSync } from 'node:fs'
import { defineConfig } from 'vite'

const tickSource = [
  'Junghans wristwatch by balogrichard',
  'https://freesound.org/people/balogrichard/sounds/853137/',
  'CC0 1.0 https://creativecommons.org/publicdomain/zero/1.0/',
].join('\n')

const licenses = ['three', '@fontsource-variable/inter', '@fontsource/cormorant-garamond']

export default defineConfig({
  plugins: [
    {
      name: 'asset-licenses',
      generateBundle() {
        const dependencies = licenses
          .map((id) => id + '\n' + readFileSync('node_modules/' + id + '/LICENSE', 'utf8'))
          .join('\n')
        const source = [readFileSync('LICENSE', 'utf8'), tickSource, dependencies].join('\n\n')
        this.emitFile({ type: 'asset', fileName: 'licenses.txt', source })
      },
    },
  ],
  build: {
    rollupOptions: {
      output: {
        manualChunks(id) {
          if (id.endsWith('/three/build/three.core.js')) return 'three-core'
          if (id.endsWith('/three/build/three.module.js')) return 'three-renderer'
          return undefined
        },
      },
    },
  },
})
