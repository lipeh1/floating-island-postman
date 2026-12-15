import { animals, STEP, weatherAt, type Animal } from '../game/archipelago'
import { advance, botInput, idle, lobby, move, seat, startRound, type Input, type Player, type World } from '../game/party'
import { classicAnimal, type Command, type Packet } from '../game/partyProtocol'
import type { Mode } from '../game/contests'
import { companions } from '../content/party'
import { roomService } from '../game/partySites'

export interface Profile { name: string, animal: Animal, mode?: Mode }
export interface Session {
  code: string
  host: number
  me: number
  game: World
  local: Player
  start(): void
  choose?(mode: Mode): void
  update(dt: number, read: () => Input): void
  close(): void
}

export function practice(profile: Profile): Session {
  const game = lobby(profile.mode)
  const player = seat(game, profile.name, profile.animal)!
  const bots = game.mode === 'rescue' ? 1 : 3
  const first = animals.indexOf(profile.animal)
  const roster = [...animals.slice(first + 1), ...animals.slice(0, first)]
  const partner = companions[profile.animal].partner
  const others = partner ? [partner, ...roster.filter(a => a !== partner)] : roster
  for (const other of others.slice(0, bots)) {
    seat(game, companions[other].name, other, true)
  }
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
        for (const bot of game.players) if (bot.bot) actions.set(bot.id, botInput(game, bot))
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
  const service = roomService(location.origin, import.meta.env.BASE_URL)
  let socket: WebSocket | undefined
  let joining: WebSocket | undefined
  let token: string | undefined
  let id: number
  let session: Session | undefined
  let stopped = false
  let attempts = 0
  let retry = 0
  let watchdog = 0
  let lag = 0
  let last: Input = idle
  let sent = 0

  function send(cmd: Command) {
    if (socket?.readyState === WebSocket.OPEN) socket.send(JSON.stringify(cmd))
  }

  function close() {
    stopped = true
    clearTimeout(retry)
    clearTimeout(watchdog)
    send({ type: 'leave' })
    socket?.close()
    joining?.close()
    socket = undefined
    joining = undefined
  }

  function update(dt: number, read: () => Input) {
    if (!session || socket?.readyState !== WebSocket.OPEN) return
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
    // 旧房间没有终场名单，沿用首次收到的终场快照，避免合影与成绩单不一致。
    if (!game.rescueResults && game.mode === 'rescue' && (game.phase === 'win' || game.phase === 'lost')) {
      const previous = session?.game
      game.rescueResults = previous?.round === game.round && previous.rescueResults?.length
        ? previous.rescueResults : game.players.filter(player => player.online)
    }
    // 老房间只回传兼容外观，本机仍展示自己选中的角色。
    if (p.animal === classicAnimal(profile.animal)) p.animal = profile.animal
    if (!session) {
      session = { code, host, me: id, game, local: { ...p }, update, start: () => send({ type: 'start' }),
        choose: mode => send({ type: 'mode', mode }), close }
      hooks.ready(session)
      return
    }
    const predicted = session.local
    const local = { ...p }
    if (session.game.round === game.round && session.game.mode === game.mode && p.hp === predicted.hp && p.hook < 0 && p.hp &&
      Math.hypot(predicted.x - p.x, predicted.z - p.z) < 1.26) {
      const follow = last.x || last.z ? .64 : .22
      local.x += (predicted.x - p.x) * follow
      local.z += (predicted.z - p.z) * follow
    }
    Object.assign(session, { host, game, local })
  }

  function connect() {
    if (stopped || joining) return
    clearTimeout(retry)
    const ws = new WebSocket(service.socket)
    joining = ws
    let reason = '暂时连不上房间。请检查网络后重试，也可以先单人练习。'
    let fatal = false
    const handshake = window.setTimeout(() => {
      disconnected()
      ws.close()
    }, 8000)
    ws.addEventListener('open', () => {
      if (stopped || joining !== ws) return ws.close()
      ws.send(JSON.stringify({ type: 'enter', ...profile, room: code, token,
        animal: classicAnimal(profile.animal), avatar: profile.animal } satisfies Command))
    })
    ws.addEventListener('message', event => {
      if (stopped || (joining !== ws && socket !== ws)) return
      const packet: Packet = JSON.parse(event.data)
      if (packet.type === 'error') {
        reason = failure[packet.reason]
        fatal = packet.reason !== 'missing'
        ws.close()
      } else if (packet.type === 'welcome') {
        id = packet.id
        token = packet.token
        code = packet.room
      } else if (packet.type === 'state') {
        if (joining === ws) {
          clearTimeout(handshake)
          const old = socket
          socket = ws
          joining = undefined
          old?.close()
          last = idle
          sent = lag = attempts = 0
          hooks.status('')
          // 在平台的单连接时限前错峰续接，拿到新快照后再放开旧连接。
          if (service.renew) retry = window.setTimeout(connect, 237000 + id * 2700)
        }
        clearTimeout(watchdog)
        watchdog = window.setTimeout(() => {
          if (ws !== socket) return
          disconnected()
          ws.close()
        }, 7500)
        sync(packet.game, packet.host)
      }
    })
    function disconnected(event?: CloseEvent) {
      clearTimeout(handshake)
      if (stopped || (socket !== ws && joining !== ws)) return
      if (joining === ws) {
        joining = undefined
        if (socket) {
          // 新请求暂时落在其他实例，原来的房间仍可继续玩。
          retry = window.setTimeout(connect, 5300)
          return
        }
      } else {
        clearTimeout(watchdog)
        socket = undefined
        if (joining) return
      }
      clearTimeout(retry)
      if (event?.code === 4001) {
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
    }
    ws.addEventListener('close', disconnected)
  }
  connect()
  return close
}
