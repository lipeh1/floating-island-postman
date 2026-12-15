import { createServer } from 'node:http'
import { once } from 'node:events'
import { WebSocket } from 'ws'
import { afterEach, expect, it } from 'vitest'
import { attachParty } from '../server/rooms'
import { codePattern, readCommand, type Enter, type Packet } from '../src/game/partyProtocol'
import type { Mode } from '../src/game/contests'

const open: WebSocket[] = []
const servers: ReturnType<typeof createServer>[] = []
async function host() {
  const server = createServer()
  servers.push(server)
  attachParty(server)
  server.listen(0, '127.0.0.1')
  await once(server, 'listening')
  const address = server.address()
  if (!address || typeof address === 'string') throw Error()
  return 'ws://127.0.0.1:' + address.port + '/api/party'
}

afterEach(async () => {
  for (const ws of open.splice(0)) ws.terminate()
  await Promise.all(servers.splice(0).map(s => new Promise(resolve => s.close(resolve))))
})

async function connect(url: string, room = '', token?: string, mode?: Mode,
  look: Pick<Enter, 'animal' | 'avatar'> = { animal: 'chick' }) {
  const ws = new WebSocket(url)
  open.push(ws)
  const messages: Packet[] = []
  ws.on('message', event => messages.push(JSON.parse(event.toString())))
  await once(ws, 'open')
  ws.send(JSON.stringify({ type: 'enter', name: '小鱼', ...look, room, token, mode }))
  await expect.poll(() => messages[0]).toBeDefined()
  const latest = () => messages.filter(p => p.type === 'state').at(-1)
  return { ws, welcome: messages[0]!, latest }
}

it('只解析合法昵称、角色和操作，客户端不能自报坐标、结算和奖励', () => {
  expect(readCommand(JSON.stringify({ type: 'enter', name: '<岛主>🍃', room: '', animal: 'cat' })))
    .toMatchObject({ name: '岛主' })
  const profile = { type: 'enter', name: '小鱼', animal: 'chick' }
  for (const invalid of ['bad', null, { type: 'enter', room: '' }, { type: 'award' },
    { ...profile, room: '', mode: 'fake' }, { type: 'mode', mode: 'unknown' },
    { ...profile, room: '', avatar: 'unknown' }, { ...profile, room: '', avatar: 'rilakkuma' },
    { ...profile, room: '', token: 'old-seat' }, { ...profile, room: 'ABCDEF', token: false },
    { type: 'input', input: { x: 10, z: 1 } }, { type: 'input', input: { x: 0, z: '0' } }]) {
    expect(readCommand(JSON.stringify(invalid))).toBeNull()
  }
  expect(readCommand('{"type":"input","input":{"x":0,"z":1,"hp":12,"score":99}}'))
    .not.toHaveProperty('input.hp')
})

it('新旧页面可同房，旧页面收到兼容外观，重连和开局保留两只新角色', async () => {
  const url = await host()
  const bear = { animal: 'cat', avatar: 'rilakkuma' } as const
  const a = await connect(url, '', undefined, 'rescue', bear)
  if (a.welcome.type !== 'welcome') throw Error()
  const { room, token } = a.welcome
  const b = await connect(url, room, undefined, undefined, { animal: 'chick', avatar: 'kiiroitori' })
  const old = await connect(url, room)
  const roster = (client: typeof a) => client.latest()?.game.players.map(p => p.animal)
  const modern = ['rilakkuma', 'kiiroitori', 'chick']
  await expect.poll(() => roster(a)).toEqual(modern)
  await expect.poll(() => roster(b)).toEqual(modern)
  await expect.poll(() => roster(old)).toEqual(['cat', 'chick', 'chick'])
  expect(JSON.stringify(b.latest())).not.toContain(token)
  const legacy = await connect(url, room, token)
  await expect.poll(() => roster(legacy)).toEqual(['cat', 'chick', 'chick'])
  const renewed = await connect(url, room, token, undefined, bear)
  renewed.ws.send(JSON.stringify({ type: 'start' }))
  await expect.poll(() => b.latest()?.game.phase).toBe('play')
  expect(roster(b)).toEqual(modern)
  expect(roster(renewed)).toEqual(modern)
})

it('建房选择玩法，只有候场房主能切换，接手房主也不能在对局中换玩法', async () => {
  const url = await host()
  const a = await connect(url, '', undefined, 'crown')
  if (a.welcome.type !== 'welcome') throw Error()
  const b = await connect(url, a.welcome.room, undefined, 'race')
  expect(b.latest()?.game.mode).toBe('crown')
  b.ws.send(JSON.stringify({ type: 'mode', mode: 'paint' }))
  b.ws.send(JSON.stringify({ type: 'input', input: { x: 1, z: 0 } }))
  await expect.poll(() => a.latest()?.game.players[1]?.vx).toBeGreaterThan(0)
  expect(a.latest()?.game.mode).toBe('crown')
  a.ws.send(JSON.stringify({ type: 'mode', mode: 'paint' }))
  await expect.poll(() => b.latest()?.game.mode).toBe('paint')
  a.ws.send(JSON.stringify({ type: 'leave' }))
  await expect.poll(() => b.latest()?.host).toBe(2)
  b.ws.send(JSON.stringify({ type: 'mode', mode: 'race' }))
  b.ws.send(JSON.stringify({ type: 'start' }))
  b.ws.send(JSON.stringify({ type: 'mode', mode: 'rescue' }))
  await expect.poll(() => b.latest()?.game.phase).toBe('play')
  await expect.poll(() => b.latest()?.game.time).toBeGreaterThan(-2.8)
  expect(b.latest()?.game).toMatchObject({ mode: 'race', phase: 'play', round: 1 })
  const c = await connect(url, a.welcome.room)
  expect(c.latest()?.game.contest.gates).toEqual(b.latest()?.game.contest.gates)
})

it('真实 WebSocket 房间同步移动与表情，限制开局，断线可接回自己的席位', async () => {
  const url = await host()
  const a = await connect(url)
  if (a.welcome.type !== 'welcome') throw Error()
  const { room, token } = a.welcome
  expect(room).toMatch(codePattern)
  const b = await connect(url, room)
  expect(b.latest()?.game.players).toHaveLength(2)
  b.ws.send(JSON.stringify({ type: 'start' }))
  a.ws.send(JSON.stringify({ type: 'input', input: { x: 1, z: 0, emote: 'wave' } }))
  await expect.poll(() => b.latest()?.game.players[0]?.x).toBeGreaterThan(.15)
  expect(b.latest()?.game.players[0]?.emote).toBe('wave')
  expect(b.latest()?.game.phase).toBe('lobby')
  const participant = b.latest()?.game.players[0]?.participantId
  expect(participant).toBeDefined()
  a.ws.close()
  await expect.poll(() => b.latest()?.host).toBe(2)
  const c = await connect(url, room, token)
  expect(c.welcome).toMatchObject({ type: 'welcome', id: 1 })
  expect(c.latest()?.game.players).toHaveLength(2)
  expect(c.latest()?.game.players[0]?.participantId).toBe(participant)
  b.ws.send(JSON.stringify({ type: 'start' }))
  b.ws.send(JSON.stringify({ type: 'start' }))
  await expect.poll(() => c.latest()?.game.phase).toBe('play')
  expect(c.latest()?.game.round).toBe(1)
  expect(c.latest()?.game.players[0]?.participantId).toBe(participant)
  expect(c.latest()?.game.schedule).toEqual(b.latest()?.game.schedule)
  b.ws.send(JSON.stringify({ type: 'leave' }))
  await expect.poll(() => c.latest()?.host).toBe(1)
  expect(c.latest()?.game.players).toHaveLength(1)
})

it('房间彼此隔离，不存在、过期和满员会返回明确原因', async () => {
  const url = await host()
  expect((await connect(url, 'ABCDEF')).welcome).toMatchObject({ reason: 'missing' })
  const a = await connect(url)
  const other = await connect(url)
  if (a.welcome.type !== 'welcome') throw Error()
  const { room } = a.welcome
  expect((await connect(url, room, 'never')).welcome).toMatchObject({ reason: 'expired' })
  await Promise.all(Array.from({ length: 7 }, () => connect(url, room)))
  expect((await connect(url, room)).welcome).toMatchObject({ reason: 'full' })
  expect(a.latest()?.game.players).toHaveLength(8)
  expect(other.latest()?.game.players).toHaveLength(1)
})
