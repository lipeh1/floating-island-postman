import { defineConfig } from 'vite'
import { attachParty } from './server/rooms.ts'

const commit = process.env.PARTY_REVISION || process.env.VERCEL_GIT_COMMIT_SHA || process.env.GITHUB_SHA || ''

export default defineConfig({
  plugins: [{
    name: 'party-rooms',
    generateBundle() {
      const version = /^[a-f0-9]{40}$/.test(commit) ? commit : 'local'
      this.emitFile({ type: 'asset', fileName: 'version.txt', source: version + '\n' })
    },
    configureServer({ httpServer }) {
      if (httpServer) attachParty(httpServer)
    },
    configurePreviewServer({ httpServer }) {
      if (httpServer) attachParty(httpServer)
    },
  }],
  build: {
    rolldownOptions: {
      input: { party: 'index.html', postman: 'postman/index.html' },
      output: {
        codeSplitting: {
          groups: [
            { name: 'three-core', test: /three\.core\.js/ },
            { name: 'three-webgl', test: /three\.module\.js/ },
            { name: 'three-gltf', test: /three[/\\]examples/ },
          ],
        },
      },
    },
  },
})
