import { readFileSync } from 'node:fs'
import { defineConfig } from 'vite'

const licenses = ['three', '@fontsource-variable/inter', '@fontsource/cormorant-garamond']

export default defineConfig({
  plugins: [
    {
      name: 'asset-licenses',
      generateBundle() {
        const source = licenses
          .map((id) => id + '\n' + readFileSync('node_modules/' + id + '/LICENSE', 'utf8'))
          .join('\n')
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
