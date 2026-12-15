import { createServer } from 'node:http'
import { createReadStream, readdirSync, statSync } from 'node:fs'
import { extname, join } from 'node:path'
import { attachParty } from './rooms.js'

const types: Record<string, string> = {
  '.html': 'text/html; charset=utf-8', '.css': 'text/css; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8', '.svg': 'image/svg+xml',
  '.glb': 'model/gltf-binary', '.txt': 'text/plain; charset=utf-8',
}

export function createSite(root: string, base = '/party/') {
  const files = new Map<string, { path: string, size: number, mime: string, tag: string }>()
  // 只公开构建目录里的已知文件，请求路径不直接拼接到文件系统。
  function scan(folder: string, prefix: string) {
    for (const item of readdirSync(folder, { withFileTypes: true })) {
      if (item.name.startsWith('.')) continue
      const path = join(folder, item.name)
      const url = prefix + item.name
      if (item.isDirectory()) scan(path, url + '/')
      const mime = types[extname(path)]
      if (!item.isFile() || !mime) continue
      const { size, mtimeMs } = statSync(path)
      const asset = { path, size, mime, tag: 'W/"' + size + '-' + Math.floor(mtimeMs) + '"' }
      files.set(url, asset)
      if (item.name === 'index.html') files.set(prefix, asset)
    }
  }
  scan(root, base)
  if (!files.has(base) || !files.has(base + 'postman/')) throw Error('请先构建派对和邮差页面')
  const endpoint = base + 'api/party'
  const server = createServer((req, res) => {
    const raw = req.url ?? ''
    const path = raw.split('?')[0]!
    res.setHeader('X-Content-Type-Options', 'nosniff')
    res.setHeader('Referrer-Policy', 'no-referrer')
    if (req.method !== 'GET' && req.method !== 'HEAD') {
      res.writeHead(405, { Allow: 'GET, HEAD' }).end()
      return
    }
    if (path === base.slice(0, -1) || path === base + 'postman') {
      res.writeHead(308, { Location: path + '/' + raw.slice(path.length) }).end()
      return
    }
    if (path === base + 'healthz') {
      res.writeHead(200, { 'Content-Type': 'text/plain', 'Cache-Control': 'no-store' }).end('ok')
      return
    }
    if (path === endpoint) {
      res.writeHead(426, { Upgrade: 'websocket' }).end()
      return
    }
    const asset = files.get(path)
    if (!asset) {
      res.writeHead(404).end()
      return
    }
    res.setHeader('Cache-Control', path.startsWith(base + 'assets/')
      ? 'public, max-age=31536000, immutable' : 'no-cache')
    res.setHeader('ETag', asset.tag)
    if (req.headers['if-none-match'] === asset.tag) {
      res.writeHead(304).end()
      return
    }
    res.writeHead(200, { 'Content-Type': asset.mime, 'Content-Length': asset.size })
    if (req.method === 'HEAD') return res.end()
    const stream = createReadStream(asset.path)
    stream.on('error', () => res.destroy())
    res.once('close', () => stream.destroy())
    stream.pipe(res)
  })
  server.on('upgrade', (req, socket) => {
    if (req.url?.split('?')[0] !== endpoint) socket.destroy()
  })
  attachParty(server, endpoint)
  return server
}
