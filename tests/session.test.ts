import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { lobby, seat } from '../src/game/party'
import type { Animal } from '../src/game/archipelago'
import { modes } from '../src/game/contests'
import type { Command, Packet } from '../src/game/partyProtocol'
import { online, practice, type Session } from '../src/party/session'
import { publicLobby, sharedLobby } from '../src/game/partySites'

const links: TestLink[] = []

class TestLink extends EventTarget {
  static OPEN = 1
  readyState = 0
  commands: Command[] = []

  constructor(readonly endpoint: URL) {
    super()
    links.push(this)
  }
  open() {
    this.readyState = 1
    this.dispatchEvent(new Event('open'))
  }
  send(json: string) { this.commands.push(JSON.parse(json)) }
  close() {
    this.readyState = 3
    this.dispatchEvent(new Event('close'))
  }
  packet(packet: Packet) {
    this.dispatchEvent(new MessageEvent('message', { data: JSON.stringify(packet) }))
  }
  connect(animal: Animal = 'chick') {
    this.open()
    this.packet({ type: 'welcome', room: 'ABCDEF', id: 1, token: 'seat-key' })
    this.state(animal)
  }
  state(animal: Animal = 'chick') {
    const game = lobby()
    seat(game, '小风车', animal)
    this.packet({ type: 'state', host: 1, game })
  }
}

function client() {
  let party!: Session
  const hooks = {
    ready: vi.fn((s: Session) => { party = s }),
    status: vi.fn(),
    error: vi.fn(),
  }
  const stop = online({ name: '小风车', animal: 'chick' }, '', hooks)
  links[0]!.connect()
  return { party, stop, hooks }
}

beforeEach(() => {
  vi.useFakeTimers()
  vi.stubGlobal('WebSocket', TestLink)
  vi.stubGlobal('window', globalThis)
  vi.stubGlobal('location', new URL('https://example.com/'))
})

afterEach(() => {
  vi.useRealTimers()
  vi.unstubAllGlobals()
  links.length = 0
})

it.each([['rilakkuma', 'cat'], ['kiiroitori', 'chick']] as const)(
  '角色 %s 可以在四种玩法中练习，接入旧房间时保留本机外观', (animal, fallback) => {
    for (const mode of modes) {
      const session = practice({ name: '小风车', animal, mode })
      expect(session.local).toMatchObject({ animal, bot: false })
      expect(session.game.mode).toBe(mode)
      const other = session.game.players.slice(1)
      expect(other).toHaveLength(mode === 'rescue' ? 1 : 3)
      expect(other[0]?.animal).toBe(animal === 'rilakkuma' ? 'kiiroitori' : 'rilakkuma')
      expect(new Set(other.map(p => p.animal)).size).toBe(other.length)
      expect(other.every(p => p.bot && p.animal !== animal)).toBe(true)
      session.close()
    }
    let party!: Session
    const stop = online({ name: '小风车', animal }, '', {
      ready: s => { party = s }, status: vi.fn(), error: vi.fn(),
    })
    const ws = links[0]!
    ws.connect(fallback)
    expect(ws.commands[0]).toMatchObject({ type: 'enter', animal: fallback, avatar: animal })
    expect(party.local.animal).toBe(animal)
    ws.state(fallback)
    expect(party.game.players[0]?.animal).toBe(animal)
    stop()
  },
)

it('旧连接超时后，不会在新连接收到第一帧前关闭它或发送方向输入', () => {
  const { party, stop, hooks } = client()
  vi.advanceTimersByTime(8100)
  expect(links[0]!.readyState).toBe(3)
  const next = links[1]!
  next.open()
  party.update(.1, () => ({ x: 1, z: 0 }))
  expect(next.readyState).toBe(1)
  expect(next.commands).toHaveLength(1)
  expect(next.commands[0]).toMatchObject({ type: 'enter', room: 'ABCDEF', token: 'seat-key' })
  next.state()
  party.update(.1, () => ({ x: 1, z: 0 }))
  expect(next.commands.at(-1)?.type).toBe('input')
  expect(hooks.ready).toHaveBeenCalledTimes(1)
  expect(hooks.error).not.toHaveBeenCalled()
  stop()
  vi.advanceTimersByTime(300000)
  expect(links).toHaveLength(2)
})

it('续接期间仍能操作，切换后只使用新连接，房间与席位不变', () => {
  const { party, stop, hooks } = client()
  const first = links[0]!
  for (let i = 0; i < 40; i++) {
    vi.advanceTimersByTime(6000)
    first.state()
  }
  party.start()
  expect(first.commands.at(-1)?.type).toBe('start')
  const renewed = links[1]!
  renewed.connect()
  expect(first.readyState).toBe(3)
  expect(renewed.commands[0]).toMatchObject({ room: 'ABCDEF', token: 'seat-key' })
  party.start()
  expect(renewed.commands.at(-1)?.type).toBe('start')
  expect(hooks.error).not.toHaveBeenCalled()
  expect(hooks.ready).toHaveBeenCalledTimes(1)
  stop()
})

it('正式前端直连常驻房间，超过五分钟也不切换连接', () => {
  vi.stubGlobal('location', new URL(publicLobby + '/?room=ABCDEF'))
  const { stop } = client()
  const first = links[0]!
  expect(first.endpoint.href).toBe(sharedLobby.replace('https:', 'wss:') + 'api/party')
  for (let i = 0; i < 55; i++) {
    vi.advanceTimersByTime(6000)
    first.state()
  }
  expect(links).toHaveLength(1)
  stop()
})

it('续接暂时找不到房间时保持原连接，稍后再次续接', () => {
  const { party, stop, hooks } = client()
  const first = links[0]!
  for (let i = 0; i < 40; i++) {
    vi.advanceTimersByTime(6000)
    first.state()
  }
  links[1]!.open()
  links[1]!.packet({ type: 'error', reason: 'missing' })
  party.start()
  expect(first.commands.at(-1)?.type).toBe('start')
  expect(first.readyState).toBe(1)
  vi.advanceTimersByTime(6000)
  links[2]!.connect()
  expect(hooks.error).not.toHaveBeenCalled()
  expect(first.readyState).toBe(3)
  stop()
})
