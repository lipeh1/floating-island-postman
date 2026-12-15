import { animals, STEP, weatherAt, type Animal } from '../game/archipelago'
import { advance, botInput, idle, lobby, move, seat, startRound, type Input, type Player, type World } from '../game/party'
import type { Command, Packet } from '../game/partyProtocol'
import { companions } from '../content/party'

export interface Profile { name: string, animal: Animal }
export interface Session {
  code: string
  host: number
  me: number
  game: World
  local: Player
  start(): void
  update(dt: number, read: () => Input): void
  close(): void
}

export function practice(profile: Profile): Session {
  const game = lobby()
  const player = seat(game, profile.name, profile.animal)!
  const other = animals[(animals.indexOf(profile.animal) + 1) % animals.length]!
  seat(game, companions[other].name, other, true)
  let lag = 0
  const actions = new Map<number, Input>()
  const session: Session = {
    code: '', host: player.id, me: player.id, game, local: player,
    start() {
      if (startRound(game)) session.local = game.players[0]!
      lag = 0
    },
    update(dt, read) {
      lag += dt
      while (lag >= STEP) {
        actions.set(player.id, read())
        const bot = game.players[1]!
        actions.set(bot.id, botInput(game, bot))
        advance(game, actions)
        lag -= STEP
      }
    },
    close() {},
  }
  session.start()
  return session
}

interface Connection {
  ready(session: Session): void
  status(message: string): void
  error(message: string): void
}

const failure = {
  missing: '没找到这个房间。核对房间码，或让朋友重新邀请你。',
  full: '这座岛已经有 8 人啦，换个房间试试。',
  invalid: '房间信息有误，请检查昵称和房间码。',
  expired: '原来的座位已释放，请重新加入。',
  busy: '岛上太热闹了，稍后再试或先来一局单人练习。',
}

export function online(profile: Profile, code: string, hooks: Connection) {
  let socket: WebSocket | undefined
  let token: string | undefined
  let id: number
  let session: Session | undefined
  let stopped = false
  let attempts = 0
  let retry = 0
  let timer = 0
  let lag = 0
  let last: Input = idle
  let sent = 0
  let aliveAt = 0

  function send(cmd: Command) {
    if (socket?.readyState === WebSocket.OPEN) socket.send(JSON.stringify(cmd))
  }

  function close() {
    stopped = true
    clearTimeout(retry)
    clearTimeout(timer)
    send({ type: 'leave' })
    socket?.close()
    socket = undefined
  }

  function update(dt: number, read: () => Input) {
    if (!session || socket?.readyState !== WebSocket.OPEN) return
    if (performance.now() - aliveAt > 7000) return socket.close()
    lag += dt
    while (lag >= STEP) {
      const input = read()
      const { game, local } = session
      if (input.x !== last.x || input.z !== last.z || input.emote || input.jump || input.use || input.dash ||
        ((input.x || input.z) && performance.now() - sent > 300)) {
        send({ type: 'input', input })
        sent = performance.now()
        last = input
      }
      // 自己的位置先在本机走一步。拾取、救援、计分与胜负只采用房间的快照。
      if (game.phase === 'play' || game.phase === 'lobby') move(game, local, input, weatherAt(game))
      lag -= STEP
    }
  }

  function sync(game: World, host: number) {
    const p = game.players.find(p => p.id === id)
    if (!p) return
    if (!session) {
      session = { code, host, me: id, game, local: { ...p }, update, start: () => send({ type: 'start' }), close }
      hooks.ready(session)
      return
    }
    const predicted = session.local
    const local = { ...p }
    if (session.game.round === game.round && p.hp === predicted.hp && p.hook < 0 && p.hp &&
      Math.hypot(predicted.x - p.x, predicted.z - p.z) < 1.26) {
      const follow = last.x || last.z ? .64 : .22
      local.x += (predicted.x - p.x) * follow
      local.z += (predicted.z - p.z) * follow
    }
    Object.assign(session, { host, game, local })
  }

  function connect() {
    const endpoint = new URL('/api/party', location.href)
    endpoint.protocol = location.protocol === 'https:' ? 'wss:' : 'ws:'
    const ws = new WebSocket(endpoint)
    socket = ws
    let reason = '暂时连不上房间。请检查网络后重试，也可以先单人练习。'
    let fatal = false
    timer = window.setTimeout(() => ws.close(), 8000)
    ws.addEventListener('open', () => {
      if (stopped || socket !== ws) return ws.close()
      send({ type: 'enter', ...profile, room: code, token })
    })
    ws.addEventListener('message', event => {
      if (stopped || socket !== ws) return
      const packet: Packet = JSON.parse(event.data)
      if (packet.type === 'error') {
        reason = failure[packet.reason]
        fatal = packet.reason !== 'missing'
        ws.close()
      } else if (packet.type === 'welcome') {
        id = packet.id
        token = packet.token
        code = packet.room
        last = idle
        lag = 0
      } else if (packet.type === 'state') {
        clearTimeout(timer)
        attempts = 0
        aliveAt = performance.now()
        hooks.status('')
        sync(packet.game, packet.host)
      }
    })
    ws.addEventListener('close', event => {
      clearTimeout(timer)
      if (stopped || socket !== ws) return
      socket = undefined
      if (event.code === 4001) {
        fatal = true
        reason = '这个座位已在另一个窗口接入。'
      }
      if (fatal || attempts >= (token ? 6 : 3)) {
        stopped = true
        hooks.error(reason)
        return
      }
      hooks.status(token ? '连接断开，正在回到小岛…' : '正在寻找房间…')
      retry = window.setTimeout(connect, Math.min(2400, 310 * 2 ** attempts++))
    })
  }
  connect()
  return close
}
