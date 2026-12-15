import { after, before, test } from 'node:test'
import { once } from 'node:events'
import { fileURLToPath } from 'node:url'
import { cp, mkdtemp, readFile, rename, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import assert from 'node:assert/strict'
import { WebSocket } from 'ws'
import { createSite } from '../.local/host/server/site.js'
import { publicLobby, sharedLobby } from '../.local/host/src/game/partySites.js'

const site = createSite(fileURLToPath(new URL('../.local/host/dist/', import.meta.url)))
const guests = ['rilakkuma', 'kiiroitori']
const models = ['island', 'party', ...guests]
let host
before(async () => {
  site.listen(0, '127.0.0.1')
  await once(site, 'listening')
  host = 'http://127.0.0.1:' + site.address().port
})
after(() => site.close())

test('独立站拒绝缺件和内容损坏的缓存，运行中资源消失会撤销就绪状态', async t => {
  const dir = await mkdtemp(join(tmpdir(), 'island-host-test-'))
  t.after(() => rm(dir, { recursive: true, force: true }))
  const app = join(dir, 'app')
  await cp(fileURLToPath(new URL('../.local/host/', import.meta.url)), app, { recursive: true })
  const dist = join(app, 'dist')
  const home = await readFile(join(dist, 'index.html'), 'utf8')
  const bundle = home.match(/src="\/party\/(assets\/[^"]+\.js)"/)[1]
  for (const name of ['models/kiiroitori.glb', 'models/rilakkuma-NOTICE.txt', bundle]) {
    const path = join(dist, name)
    await rename(path, join(dir, 'stored'))
    assert.throws(() => createSite(dist), /构建/)
    await rename(join(dir, 'stored'), path)
  }
  const file = join(dist, 'models/rilakkuma.glb.br')
  const bytes = await readFile(file)
  await writeFile(file, Buffer.alloc(bytes.length))
  assert.throws(() => createSite(dist), /构建/)
  await writeFile(file, bytes)
  const server = createSite(dist)
  server.listen(0, '127.0.0.1')
  await once(server, 'listening')
  try {
    const url = 'http://127.0.0.1:' + server.address().port + '/party/healthz'
    assert.equal((await fetch(url)).status, 200)
    await rename(join(dist, bundle), join(dir, 'stored'))
    assert.equal((await fetch(url)).status, 503)
  } finally {
    server.close()
  }
})

test('子目录页面、返回链接、资源和缓存都可用', async () => {
  for (const route of ['/party/', '/party/postman/']) {
    const res = await fetch(host + route)
    const html = await res.text()
    assert.equal(res.status, 200)
    assert.match(html, route.endsWith('postman/') ? /href="\/party\/"/ : /href="\/party\/postman\/"/)
    for (const [, path] of html.matchAll(/(?:src|href)="(\/[^"]+)"/g)) {
      assert.ok(path.startsWith('/party/'), path)
      assert.equal((await fetch(host + path, { method: 'HEAD' })).status, 200, path)
    }
  }
  for (const name of guests) {
    const res = await fetch(host + '/party/models/' + name + '-NOTICE.txt')
    assert.equal(res.status, 200)
    assert.match(await res.text(), /单独授权说明/)
  }
  for (const name of models) {
    const url = host + '/party/models/' + name + '.glb'
    const res = await fetch(url)
    assert.equal(res.headers.get('content-type'), 'model/gltf-binary')
    assert.equal(Buffer.from(await res.arrayBuffer()).toString('ascii', 0, 4), 'glTF')
    const cached = await fetch(url, { headers: { 'If-None-Match': res.headers.get('etag') } })
    assert.equal(cached.status, 304)
  }
  assert.equal((await fetch(host + '/party?room=ABCDEF')).url, host + '/party/?room=ABCDEF')
})

test('模型预压缩可无损还原，不支持 Brotli 的浏览器获取原文件', async () => {
  for (const name of models) {
    const url = host + '/party/models/' + name + '.glb'
    const plain = await fetch(url, { headers: { 'Accept-Encoding': 'gzip, br;q=0' } })
    assert.equal(plain.headers.get('content-encoding'), null)
    const compact = await fetch(url, { headers: { 'Accept-Encoding': 'gzip, br', 'If-None-Match': plain.headers.get('etag') } })
    assert.equal(compact.status, 200)
    assert.equal(compact.headers.get('vary'), 'Accept-Encoding')
    assert.equal(compact.headers.get('content-encoding'), 'br')
    assert.equal(compact.headers.get('content-type'), 'model/gltf-binary')
    assert.ok(Number(compact.headers.get('content-length')) < Number(plain.headers.get('content-length')))
    assert.deepEqual(Buffer.from(await compact.arrayBuffer()), Buffer.from(await plain.arrayBuffer()))
    const cached = await fetch(url, { headers: { 'Accept-Encoding': 'br;q=1.0', 'If-None-Match': compact.headers.get('etag') } })
    assert.equal(cached.status, 304)
    assert.equal((await fetch(url + '.br')).status, 404)
  }
})

test('只提供游戏静态资源，不接管其他页面或服务端代码', async () => {
  for (const path of ['/', '/api/party', '/party/server/site.js', '/party/package.json', '/party/not-found']) {
    assert.equal((await fetch(host + path)).status, 404)
  }
  assert.equal((await fetch(host + '/party/', { method: 'POST' })).status, 405)
  assert.equal((await fetch(host + '/party/api/party')).status, 426)
  assert.equal(await (await fetch(host + '/party/healthz')).text(), 'ok')
  assert.match((await (await fetch(host + '/party/version.txt')).text()).trim(), /^(?:local|[a-f0-9]{40})$/)
})

test('同端口和两个正式入口的 WebSocket 能加入同一间房，其他站点不可加入', { timeout: 8000 }, async () => {
  const clients = []
  const remote = new URL(sharedLobby)
  const join = async (room, origin = host) => {
    const headers = origin === host ? {} : { Host: remote.host }
    const ws = new WebSocket(host.replace('http:', 'ws:') + '/party/api/party', { origin, headers })
    clients.push(ws)
    await once(ws, 'open')
    ws.send(JSON.stringify({ type: 'enter', room, name: '海风', animal: 'cat' }))
    return JSON.parse((await once(ws, 'message'))[0].toString())
  }
  try {
    const a = await join('', publicLobby)
    const b = await join(a.room, remote.origin)
    const c = await join(a.room)
    assert.equal(a.type, 'welcome')
    assert.equal(b.room, a.room)
    assert.equal(c.room, a.room)
    assert.notEqual(a.id, b.id)
    await assert.rejects(join(a.room, 'https://example.org'), { code: 'ECONNRESET' })
  } finally {
    for (const ws of clients) ws.terminate()
  }
})

test('只允许内部空闲检查预留重启窗口，联机和断线重连期间拒绝切换', { timeout: 8000 }, async () => {
  const root = fileURLToPath(new URL('../.local/host/dist/', import.meta.url))
  const server = createSite(root)
  server.listen(0, '127.0.0.1')
  await once(server, 'listening')
  const base = 'http://127.0.0.1:' + server.address().port
  const reserve = (headers = {}) => fetch(base + '/_island-party/reserve', { method: 'POST', headers })
  const open = () => new WebSocket(base.replace('http:', 'ws:') + '/party/api/party')
  try {
    assert.equal((await reserve({ Origin: publicLobby })).status, 405)
    assert.equal((await fetch(base + '/party/_island-party/reserve', { method: 'POST' })).status, 405)
    const a = open()
    await once(a, 'open')
    assert.equal((await reserve()).status, 409)
    a.send(JSON.stringify({ type: 'enter', room: '', animal: 'cat', name: '小岛' }))
    const welcome = JSON.parse((await once(a, 'message'))[0].toString())
    a.close()
    await once(a, 'close')
    assert.equal((await reserve()).status, 409)
    const b = open()
    await once(b, 'open')
    b.send(JSON.stringify({ type: 'enter', room: welcome.room, token: welcome.token, animal: 'cat', name: '小岛' }))
    assert.equal(JSON.parse((await once(b, 'message'))[0].toString()).type, 'welcome')
    b.send(JSON.stringify({ type: 'leave' }))
    await once(b, 'close')
    assert.equal((await reserve()).status, 204)
    await assert.rejects(once(open(), 'open'), { code: 'ECONNRESET' })
    assert.equal((await fetch(base + '/party/healthz')).status, 200)
  } finally {
    server.close()
  }
})
