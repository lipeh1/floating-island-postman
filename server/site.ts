import { createServer } from 'node:http'
import { createReadStream, readdirSync, statSync } from 'node:fs'
import { extname, join } from 'node:path'
import { attachParty } from './rooms.js'
import { verifyRuntime } from './runtime.js'

const types: Record<string, string> = {
  '.html': 'text/html; charset=utf-8', '.css': 'text/css; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8', '.svg': 'image/svg+xml',
  '.glb': 'model/gltf-binary', '.txt': 'text/plain; charset=utf-8',
}

function describe(path: string) {
  const stats = statSync(path, { throwIfNoEntry: false })
  if (!stats?.isFile()) return
  return { path, size: stats.size, tag: 'W/"' + stats.size + '-' + Math.floor(stats.mtimeMs) + '"' }
}

function acceptsBrotli(header = '') {
  return header.split(',').some(value => {
    const br = /^br(?:\s*;\s*q\s*=\s*(0(?:\.\d{0,3})?|1(?:\.0{0,3})?))?$/i.exec(value.trim())
    return br && Number(br[1] ?? 1) > 0
  })
}

type Asset = NonNullable<ReturnType<typeof describe>>

export function createSite(root: string, base = '/party/') {
  verifyRuntime(join(root, '..'))
  const files = new Map<string, { raw: Asset, mime: string, br?: Asset }>()
  // 只公开构建目录里的已知文件，请求路径不直接拼接到文件系统。
  function scan(folder: string, prefix: string) {
    for (const item of readdirSync(folder, { withFileTypes: true })) {
      if (item.name.startsWith('.')) continue
      const path = join(folder, item.name)
      const url = prefix + item.name
      if (item.isDirectory()) scan(path, url + '/')
      const mime = types[extname(path)]
      if (!item.isFile() || !mime) continue
      const asset = { raw: describe(path)!, mime, br: path.endsWith('.glb') ? describe(path + '.br') : undefined }
      files.set(url, asset)
      if (item.name === 'index.html') files.set(prefix, asset)
    }
  }
  scan(root, base)
  if (!files.has(base) || !files.has(base + 'postman/')) throw Error('请先构建派对和邮差页面')
  const assets = [...new Set(files.values())].flatMap(f => f.br ? [f.raw, f.br] : [f.raw])
  const endpoint = base + 'api/party'
  const server = createServer((req, res) => {
    const raw = req.url ?? ''
    const path = raw.split('?')[0]!
    res.setHeader('X-Content-Type-Options', 'nosniff')
    res.setHeader('Referrer-Policy', 'no-referrer')
    // 只接受容器内部的回环请求。此地址不在网关转发的 /party/ 下。
    if (path === '/_island-party/reserve' && req.method === 'POST' &&
      req.socket.remoteAddress === '127.0.0.1' && req.headers.origin === undefined &&
      req.headers.host === '127.0.0.1:' + req.socket.localPort) {
      res.writeHead(reserveRestart() ? 204 : 409, { 'Cache-Control': 'no-store' }).end()
      return
    }
    if (req.method !== 'GET' && req.method !== 'HEAD') {
      res.writeHead(405, { Allow: 'GET, HEAD' }).end()
      return
    }
    if (path === base.slice(0, -1) || path === base + 'postman') {
      res.writeHead(308, { Location: path + '/' + raw.slice(path.length) }).end()
      return
    }
    if (path === base + 'healthz') {
      // 启动时已经逐文件核验内容。运行中只核对文件元数据，避免在请求内重复读取模型。
      const ready = assets.every(asset => describe(asset.path)?.tag === asset.tag)
      res.writeHead(ready ? 200 : 503, { 'Content-Type': 'text/plain', 'Cache-Control': 'no-store' })
        .end(ready ? 'ok' : 'unavailable')
      return
    }
    if (path === endpoint) {
      res.writeHead(426, { Upgrade: 'websocket' }).end()
      return
    }
    const file = files.get(path)
    if (!file) {
      res.writeHead(404).end()
      return
    }
    const variant = file.br && acceptsBrotli(req.headers['accept-encoding']) ? file.br : undefined
    const asset = variant ?? file.raw
    if (file.br) res.setHeader('Vary', 'Accept-Encoding')
    if (variant) res.setHeader('Content-Encoding', 'br')
    res.setHeader('Cache-Control', path.startsWith(base + 'assets/')
      ? 'public, max-age=31536000, immutable' : 'no-cache')
    res.setHeader('ETag', asset.tag)
    if (req.headers['if-none-match'] === asset.tag) {
      res.writeHead(304).end()
      return
    }
    res.writeHead(200, { 'Content-Type': file.mime, 'Content-Length': asset.size })
    if (req.method === 'HEAD') return res.end()
    const stream = createReadStream(asset.path)
    stream.on('error', () => res.destroy())
    res.once('close', () => stream.destroy())
    stream.pipe(res)
  })
  server.on('upgrade', (req, socket) => {
    if (req.url?.split('?')[0] !== endpoint) socket.destroy()
  })
  const reserveRestart = attachParty(server, endpoint)
  return server
}
