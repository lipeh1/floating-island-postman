import { defineConfig } from 'vite'
import { attachParty } from './server/rooms.ts'

export default defineConfig({
  plugins: [{
    name: 'party-rooms',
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
