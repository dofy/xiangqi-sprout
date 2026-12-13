import { xiang } from './src/variant.ts'
import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import { mkdirSync, copyFileSync } from 'node:fs'
import metadata from './package.json' with { type: 'json' }
import { offlineApp } from './pwa/plugin.ts'

mkdirSync('public/engine', { recursive: true })
const files = xiang
  ? ['Copying.txt']
  : ['bin/stockfish-19-lite-single.js', 'bin/stockfish-19-lite-single.wasm', 'Copying.txt']
const engine = files.map((path) => {
  const asset = '/engine/' + path.split('/').pop()
  copyFileSync('node_modules/stockfish/' + path, 'public' + asset)
  return asset
})

export default defineConfig({
  plugins: [react(), offlineApp(metadata.version, ['/sprout.svg', ...engine])],
  server: {
    proxy: { '/api': { target: 'http://127.0.0.1:8787', ws: true }, '/auth': 'http://127.0.0.1:8787' },
  },
})
