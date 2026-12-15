import { randomBytes, randomInt } from 'node:crypto'
import { performance } from 'node:perf_hooks'
import type { IncomingMessage } from 'node:http'
import type { Duplex } from 'node:stream'
import { WebSocket, WebSocketServer } from 'ws'
import { STEP } from '../src/game/archipelago.js'
import { advance, chooseMode, lobby, release, seat, startRound, type Input, type World } from '../src/game/party.js'
import { alphabet, classicAnimal, readCommand, type Enter, type Packet } from '../src/game/partyProtocol.js'
import { roomOriginAllowed } from '../src/game/partySites.js'

const GRACE = 20_000
const CLOCK = STEP * 1000
const MAX_ROOMS = 64

interface Member {
  id: number
  classic: boolean
  socket?: WebSocket
  token: string
  until: number
  input: Input
  inputAt: number
}

interface Room {
  code: string
  game: World
  members: Member[]
  host: number
  next: number
  published: number
}

function send(ws: WebSocket, packet: Packet) {
  if (ws.readyState === WebSocket.OPEN) ws.send(JSON.stringify(packet))
}

function broadcast(room: Room) {
  const packet: Packet = { type: 'state', host: room.host, game: room.game }
  // 兼容未刷新的旧页面。仅在需要时生成一份旧版快照，不改房间里的角色。
  const serialize = (classic: boolean) => JSON.stringify(packet, (key, value) => {
    if (classic && key === 'animal') return classicAnimal(value)
    return typeof value === 'number' ? Math.round(value * 1000) / 1000 : value
  })
  let full: string | undefined, fallback: string | undefined
  for (const m of room.members) {
    const ws = m.socket
    if (ws?.readyState !== WebSocket.OPEN || ws.bufferedAmount >= 64 * 1024) continue
    ws.send(m.classic ? (fallback ??= serialize(true)) : (full ??= serialize(false)))
  }
  room.published = performance.now()
}

function newCode() {
  return Array.from({ length: 6 }, () => alphabet[randomInt(alphabet.length)]).join('')
}

function cleanup(room: Room, now: number) {
  room.members = room.members.filter(m => m.socket || m.until > now)
  room.game.players = room.game.players.filter(p => room.members.some(m => m.id === p.id))
  if (!room.members.some(m => m.id === room.host && m.socket)) {
    room.host = room.members.find(m => m.socket)?.id ?? 0
  }
}

function step(room: Room, now: number) {
  cleanup(room, now)
  if (!room.host) {
    room.next = now
    return
  }
  const done = room.game.phase === 'lost' || room.game.phase === 'win'
  if (!done) {
    room.next = Math.max(room.next, now - 250)
    while (room.next <= now) {
      const actions = new Map<number, Input>()
      for (const m of room.members) {
        if (!m.socket || m.inputAt + 900 < now) continue
        actions.set(m.id, m.input)
        // 持续方向保留，一次性按键只消费一帧。
        m.input = { x: m.input.x, z: m.input.z }
      }
      advance(room.game, actions)
      room.next += CLOCK
    }
  }
  const justEnded = !done && (room.game.phase === 'lost' || room.game.phase === 'win')
  if (justEnded || now - room.published >= (done ? 1200 : 72)) broadcast(room)
}

interface UpgradeServer {
  on(event: 'upgrade', callback: (req: IncomingMessage, socket: Duplex, head: Buffer) => void): unknown
  once(event: 'close', callback: () => void): unknown
}

export function attachParty(server: UpgradeServer, path = '/api/party') {
  const wss = new WebSocketServer({ noServer: true, maxPayload: 1024, perMessageDeflate: false })
  const rooms = new Map<string, Room>()
  let interval: NodeJS.Timeout | undefined
  let restartUntil = 0

  function startClock() {
    if (interval) return
    interval = setInterval(() => {
      const now = performance.now()
      for (const [code, room] of rooms) {
        step(room, now)
        if (!room.members.length) rooms.delete(code)
      }
      if (rooms.size === 0) {
        clearInterval(interval)
        interval = undefined
      }
    }, 1000 / 60).unref()
  }

  server.on('upgrade', (req, socket, head) => {
    if (req.url?.split('?')[0] !== path) return
    if (performance.now() < restartUntil) return socket.destroy()
    if (req.headers.origin !== undefined && !roomOriginAllowed(req.headers.origin, req.headers.host, path)) {
      return socket.destroy()
    }
    wss.handleUpgrade(req, socket, head, ws => wss.emit('connection', ws))
  })

  wss.on('connection', ws => {
    let joined: { room: Room, member: Member } | undefined
    let rateStart = performance.now()
    let count = 0
    const timeout = setTimeout(() => ws.close(1008), 8000).unref()

    function refuse(reason: Extract<Packet, { type: 'error' }>['reason']) {
      send(ws, { type: 'error', reason })
      ws.close(1008)
    }

    function enter(cmd: Enter) {
      clearTimeout(timeout)
      const now = performance.now()
      let room = rooms.get(cmd.room)
      if (!room) {
        if (cmd.room) return refuse('missing')
        if (rooms.size >= MAX_ROOMS) return refuse('busy')
        let code = newCode()
        while (rooms.has(code)) code = newCode()
        room = { code, game: lobby(cmd.mode), members: [], host: 0, next: now, published: now }
        rooms.set(code, room)
      }
      cleanup(room, now)
      const classic = cmd.avatar === undefined && classicAnimal(cmd.animal) === cmd.animal
      let member = room.members.find(m => m.token === cmd.token)
      if (cmd.token && !member) return refuse('expired')
      if (member) {
        const oldSocket = member.socket
        member.socket = ws
        member.classic = classic
        oldSocket?.close(4001)
        room.game.players.find(p => p.id === member!.id)!.online = true
      } else {
        const base = cmd.name || '海岛客'
        let name = base
        let suffix = 1
        while (room.game.players.some(p => p.name === name)) {
          name = Array.from(base).slice(0, 7).join('') + ++suffix
        }
        const player = seat(room.game, name, cmd.avatar ?? cmd.animal)
        if (!player) return refuse('full')
        member = { id: player.id, classic, token: randomBytes(18).toString('hex'), socket: ws, until: 0,
          input: { x: 0, z: 0 }, inputAt: now }
        room.members.push(member)
      }
      joined = { room, member }
      room.host ||= member.id
      send(ws, { type: 'welcome', id: member.id, room: room.code, token: member.token })
      broadcast(room)
      startClock()
    }

    function disconnect(quit: boolean) {
      clearTimeout(timeout)
      if (!joined || joined.member.socket !== ws) return
      const { member, room } = joined
      const now = performance.now()
      member.socket = undefined
      member.until = quit ? now : now + GRACE
      member.input = { x: 0, z: 0 }
      const player = room.game.players.find(p => p.id === member.id)!
      player.online = false
      release(room.game, player)
      cleanup(room, now)
      joined = undefined
      if (!room.members.length) rooms.delete(room.code)
      else broadcast(room)
    }

    ws.on('message', (data, binary) => {
      const now = performance.now()
      if (now - rateStart > 1000) {
        rateStart = now
        count = 0
      }
      if (binary || ++count > 90) return ws.close(1008)
      const cmd = readCommand(data.toString())
      if (!cmd) return refuse('invalid')
      if (!joined) {
        if (cmd.type === 'enter') return enter(cmd)
        return refuse('invalid')
      }
      const { member, room } = joined
      if (member.socket !== ws) return
      if (cmd.type === 'leave') {
        disconnect(true)
        return ws.close()
      }
      if (room.host === member.id && (
        (cmd.type === 'mode' && chooseMode(room.game, cmd.mode)) ||
        (cmd.type === 'start' && startRound(room.game))
      )) {
        for (const m of room.members) m.input = { x: 0, z: 0 }
        room.next = now
        broadcast(room)
      }
      if (cmd.type === 'input') {
        const { x, z, jump, dash, use, emote } = cmd.input
        const prev = member.input
        member.input = { x, z, jump: jump || prev.jump, dash: dash || prev.dash,
          use: use || prev.use, emote: emote || prev.emote }
        member.inputAt = now
      }
    })
    ws.on('error', () => ws.terminate())
    ws.on('close', () => disconnect(false))
  })

  server.once('close', () => {
    clearInterval(interval)
    for (const ws of wss.clients) ws.terminate()
    wss.close()
    rooms.clear()
  })

  // 包含正在握手的连接和暂时掉线的席位。只在空房时短暂暂停新连接。
  return function reserveRestart() {
    if (wss.clients.size || rooms.size) return false
    restartUntil = performance.now() + 15_000
    return true
  }
}
