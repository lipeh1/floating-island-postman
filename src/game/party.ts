import {
  STEP, LENGTH, WAVE, LIMIT, events, hexes, posts, crateSpawns, dock, highGround, distance,
  weatherAt, tileAt, tileY, floorY, onWhale, normalize, shuffled,
  type Animal, type Point, type Emote, type Weather, type EventName,
} from './archipelago.js'
import {
  ability, activate, contest, contestBot, gate, grantCrown, relinquish, resolveContest, type Contest, type Mode,
} from './contests.js'

export interface Player extends Point {
  id: number
  participantId: number
  name: string
  animal: Animal
  bot: boolean
  online: boolean
  y: number
  vx: number
  vy: number
  vz: number
  yaw: number
  hp: number
  star: number
  score: number
  saves: number
  passes: number
  relay?: Point & { y: number, at: number, value: number, from: string }
  hook: number
  wet: number
  shield: number
  boost: number
  dash: number
  nextDash: number
  nextSkill: number
  splash: number
  flash: number
  emote: Emote | null
  emoteEnd: number
}

export interface Crate extends Point { owner: number }
export type RescueResult = Pick<Player, 'participantId' | 'name' | 'animal' | 'bot' | 'score' | 'saves' | 'passes'>
export interface Pickup extends Point {
  type: 'star' | 'gear' | 'gold' | 'shield' | 'speed'
  ready: number
}
export interface World {
  mode: Mode
  contest: Contest
  phase: 'lobby' | 'play' | 'win' | 'lost'
  time: number
  round: number
  nextParticipantId: number
  players: Player[]
  rescueResults: RescueResult[]
  schedule: EventName[]
  cracks: number[]
  crates: Crate[]
  pickups: Pickup[]
  repaired: number
  total: number
  goal: number
}
export interface Input extends Point { jump?: boolean, use?: boolean, dash?: boolean, emote?: Emote }
export const idle: Input = { x: 0, z: 0 }
export const DASH_DELAY = 3.2
export const WET_LIMIT = 2.5
export const MAX_HP = 3
export const RELAY_TIME = .42

// 每一场只开放一盏新灯，漏掉的灯可以在后续事件中补上。
export function lightProgress(world: World) {
  const quota = world.goal / events.length
  const available = Math.min(events.length, 1 + Math.floor(Math.max(0, world.time) / WAVE))
  return {
    lit: quota ? Math.floor(world.total / quota) : 0,
    target: available * quota,
  }
}

export function lobby(mode: Mode = 'rescue', random = Math.random): World {
  return {
    mode, contest: contest(mode, random),
    phase: 'lobby', time: 0, round: 0, nextParticipantId: 1, players: [], rescueResults: [],
    schedule: [], cracks: [], pickups: [],
    crates: mode === 'rescue' ? crateSpawns.map(i => ({ ...hexes[i]!, owner: 0 })) : [],
    total: 0, goal: 0, repaired: 0,
  }
}

export type Identity = Pick<Player, 'id' | 'participantId' | 'name' | 'animal' | 'bot' | 'online'>

export function resultFor<T extends Pick<Player, 'participantId'>>(rows: readonly T[], player: Player) {
  // 两个入口分批更新，旧房间缺少参赛编号时只显示公共成绩。
  if (player.participantId === undefined) return
  return rows.find(row => row.participantId === player.participantId)
}

const startingPositions = [
  { x: 0, z: 1.36 }, { x: 1.54, z: .47 }, { x: -1.54, z: .47 }, { x: 0, z: -1.4 },
  { x: -2.93, z: -1.7 }, { x: 2.93, z: -1.7 }, { x: -4.24, z: 2.12 }, { x: 4.24, z: 2.12 },
]

function makePlayer(profile: Identity): Player {
  const { id, participantId, name, animal, bot, online } = profile
  return {
    id, participantId, name, animal, bot, online, ...startingPositions[id - 1]!, y: 0, vx: 0, vy: 0, vz: 0, yaw: 0,
    hp: MAX_HP, star: 0, score: 0, saves: 0, passes: 0, hook: -1, wet: 0, shield: -4, boost: -4,
    dash: -4, nextDash: -4, nextSkill: -4, splash: -4, flash: -4, emote: null, emoteEnd: -4,
  }
}

export function seat(world: World, name: string, animal: Animal, bot = false) {
  if (world.players.length >= LIMIT) return
  let id = 1
  while (world.players.some(p => p.id === id)) id++
  // 座号可复用，参赛编号在房间存续期间唯一。重连沿用原玩家，不会再次入座。
  const player = makePlayer({ id, participantId: world.nextParticipantId++, name, animal, bot, online: true })
  if (world.phase === 'play') {
    Object.assign(player, startingPositions[(id - 1) % 4])
    player.shield = world.time + 4
  }
  world.players.push(player)
  return player
}

export function release(world: World, p: Player) {
  if (!p.online) relinquish(world, p)
  p.hook = -1
  for (const c of world.crates) {
    if (c.owner === p.id) {
      c.owner = 0
      const i = tileAt(p)
      Object.assign(c, i >= 0 && i !== 1 && tileY(i, weatherAt(world)) > -1
        ? { x: p.x, z: p.z } : hexes[crateSpawns[world.crates.indexOf(c)]!]!)
    }
  }
}

function starSite(world: World, w: Weather, random: () => number): Point {
  const plants = hexes.filter((h, i) =>
    i !== 1 && i !== 9 && !w.broken.includes(i) &&
    !world.pickups.some(s => distance(s, h) < 1.45))
  const h = plants[Math.floor(random() * plants.length)] ?? hexes[8]!
  const sign = h.x > 0 ? -1 : 1
  return { x: h.x + .92 * sign, z: h.z + .32 * (random() - .5) }
}

function resetRound(world: World, mode: Mode, random = Math.random) {
  const { round, nextParticipantId, players } = world
  Object.assign(world, lobby(mode, random), { round, nextParticipantId, players: players.map(makePlayer) })
}

export function chooseMode(world: World, mode: Mode) {
  if (world.phase === 'play' || (world.phase === 'lobby' && world.mode === mode)) return false
  resetRound(world, mode)
  return true
}

export function startRound(world: World, random = Math.random) {
  if (world.phase === 'play' || !world.players.some(p => p.online && !p.bot)) return false
  resetRound(world, world.mode, random)
  world.phase = 'play'
  world.time = -3
  world.round++
  if (world.mode !== 'rescue') return true
  const people = world.players.filter(p => p.online && !p.bot).length
  const deck = shuffled(events, random)
  const cracks = shuffled([0, 2, 3, 4, 5, 6, 8, 10, 12, 13, 14, 15, 16, 17, 18], random).slice(0, 6)
  Object.assign(world, { schedule: deck, cracks, goal: (2 + Math.ceil(people * 1.75)) * events.length })
  const w = weatherAt(world)
  for (let i = 0; i < Math.min(9, 4 + people); i++) {
    world.pickups.push({ ...starSite(world, w, random), type: 'star', ready: 0 })
  }
  return true
}

function crateAt(world: World, p: Player) {
  return world.crates.find(c => c.owner === p.id)
}

export function ground(world: World, p: Point, w: Weather) {
  const y = floorY(p, w)
  return world.crates.some(c => !c.owner && distance(c, p) < .7) ? y + 1.07 : y
}

export function interaction(world: World, p: Player, w: Weather) {
  if (!p.hp || !p.online) return { kind: 'none' } as const
  if (world.mode !== 'rescue') return { kind: ability(world, p) } as const
  const friend = world.players.find(other => other.online && !other.hp && distance(other, p) < 1.85)
  if (friend) return { kind: 'revive', friend } as const
  if (p.hook >= 0 && w.canHook) return { kind: 'unhook' } as const
  if (crateAt(world, p)) return { kind: 'put' } as const
  if (w.canHook) {
    const index = posts.findIndex(post => distance(post, p) < 1.7 && tileY(tileAt(post), w) > -1)
    if (index >= 0) return { kind: 'hook', index } as const
  }
  // 一颗星只能交接一次。选离金圈最近的空手队友，避免在人群中反复传回。
  if (p.star && !p.bot && !p.relay && p.y >= -.1 && world.phase === 'play') {
    const ahead = distance(p, dock) - .45
    const partner = nearest(dock, world.players.filter(q => q.id !== p.id && q.online && q.hp &&
      !q.bot && !q.star && q.hook < 0 && q.y >= -.1 && !crateAt(world, q) &&
      distance(p, q) <= 4.6 && distance(q, dock) < ahead))
    if (partner) return { kind: 'pass', partner } as const
  }
  const crate = world.crates.find(c => !c.owner && distance(c, p) < 1.62 && floorY(c, w) > -1)
  if (crate) return { kind: 'take', crate } as const
  return { kind: 'none' } as const
}

function use(world: World, p: Player, w: Weather) {
  if (world.mode !== 'rescue') return activate(world, p)
  const action = interaction(world, p, w)
  switch (action.kind) {
    case 'revive': {
      const friend = action.friend
      friend.hp = 2
      friend.shield = world.time + 5
      friend.emote = 'heart'
      friend.emoteEnd = world.time + 2
      p.saves++
      break
    }
    case 'pass': {
      const { partner } = action
      partner.star = p.star
      partner.relay = { from: p.name, value: p.star, at: world.time, x: p.x, y: p.y, z: p.z }
      p.star = 0
      p.passes++
      break
    }
    case 'hook':
      p.hook = action.index
      p.vx = p.vy = p.vz = 0
      break
    case 'take':
      action.crate.owner = p.id
      break
    case 'unhook':
    case 'put':
      release(world, p)
      if (action.kind === 'put') p.y = Math.max(p.y, ground(world, p, w))
      break
  }
}

function hurt(world: World, p: Player) {
  release(world, p)
  if (world.mode !== 'rescue') {
    relinquish(world, p)
    p.flash = world.time + .8
    p.shield = world.time + .95
    p.boost = p.dash = world.time
  } else if (world.phase === 'play' && world.time >= p.shield) {
    p.hp--
    p.star = 0
    delete p.relay
    p.flash = world.time + 1
    p.shield = world.time + 4
  }
  p.vx = p.vy = p.vz = p.wet = 0
  const home = gate(world, p.score - 1) ?? startingPositions[(p.id - 1) % 4]!
  p.x = home.x
  p.z = home.z
  p.y = 1.7
  if (!p.hp) {
    p.emote = 'help'
    p.emoteEnd = world.time + LENGTH
  }
}

function reward(world: World, p: Player, w: Weather, random: () => number) {
  const { target } = lightProgress(world)
  const capacity = p.bot ? Math.min(target, world.goal - 3) : target
  // 即使电脑被风吹进金圈，最后三点灯火也由真人补齐。
  if (p.bot && world.total >= capacity) return
  if (p.star && distance(p, dock) < 1.68) {
    if (p.star === 2) world.repaired++
    const value = p.star + (p.relay ? 1 : 0)
    const surplus = world.total + value > capacity
    world.total = Math.min(capacity, world.total + value)
    p.score += p.star
    p.star = 0
    if (surplus || p.score % 3 === 0) p.hp = Math.min(MAX_HP, p.hp + 1)
    return
  }
  for (const item of world.pickups) {
    if (item.ready > world.time || distance(p, item) > .93 || floorY(item, w) < -1) continue
    if (item.type === 'shield') p.shield = world.time + 15
    else if (item.type === 'speed') p.boost = world.time + 16
    else if (!p.star) {
      delete p.relay
      p.star = item.type === 'gear' ? 2 : item.type === 'gold' ? 3 : 1
    } else continue
    if (item.type === 'star') {
      Object.assign(item, starSite(world, w, random))
      item.ready = world.time + 3.5
    } else item.ready = LENGTH + 1
    break
  }
}

export function move(world: World, p: Player, input: Input, w: Weather, dt = STEP) {
  const t = world.time
  if (!p.hp || !p.online || t < 0) return
  if (p.hook >= 0) {
    if (!w.canHook || input.jump) p.hook = -1
    else return
  }
  const dir = normalize(input.x, input.z)
  const floor = ground(world, p, w)
  if (input.jump && p.y <= floor + .07 && p.vy <= .01 && floor > -1) p.vy = 7.65
  if (p.dash <= t) {
    if (Math.abs(dir.x) + Math.abs(dir.z) > .01) p.yaw = Math.atan2(dir.x, dir.z)
    if (input.dash && p.nextDash <= t && p.y >= -.1) {
      p.dash = t + .18
      p.nextDash = t + DASH_DELAY
      p.vx = 12 * Math.sin(p.yaw)
      p.vz = 12 * Math.cos(p.yaw)
    } else {
      const holder = world.contest.owner === p.id
      const normal = holder || crateAt(world, p) ? 3.45 : 4.65
      const fast = holder ? 5.84 : 7.1
      const speed = (p.boost > t && !crateAt(world, p) ? fast : normal) * (p.wet > 0 ? .84 : 1)
      let vx = dir.x * speed
      let vz = dir.z * speed
      if (w.event === 'twister' && w.active && p.shield < t) {
        const wind = Math.max(0, 1 - distance(w.vortex, p) / 4.3)
        vx += 2.75 * Math.sin(t * .82) + wind * (p.z - w.vortex.z) * 5
        vz += 2.3 * Math.cos(t * .82) - wind * (p.x - w.vortex.x) * 5
        if (wind > .69 && p.y < .1) p.vy = 6
      }
      const gain = 1 - Math.exp(-dt * (p.y > floor + .1 ? 8 : 18))
      p.vx += (vx - p.vx) * gain
      p.vz += (vz - p.vz) * gain
    }
  }
  const next = { x: p.x + p.vx * dt, z: p.z + p.vz * dt }
  const nextFloor = ground(world, next, w)
  // 高差挡住步行。跳到箱顶或高台后再落脚。
  if (nextFloor <= p.y + .23 || nextFloor < floor) {
    p.x = next.x
    p.z = next.z
  } else {
    if (ground(world, { x: next.x, z: p.z }, w) <= p.y + .23) p.x = next.x
    if (ground(world, { x: p.x, z: next.z }, w) <= p.y + .23) p.z = next.z
  }
  const base = ground(world, p, w)
  p.vy -= dt * 19
  p.y += p.vy * dt
  if (p.y <= base) {
    p.y = base
    p.vy = 0
  }
}

function updateWeather(world: World, w: Weather, previous: Weather, random: () => number) {
  // 在处理互动之前一起松绳，风停这一步即可以传星或接星。
  if (previous.canHook && !w.canHook) for (const p of world.players) p.hook = -1
  if (w.wave !== previous.wave || w.age < STEP && previous.event === 'calm') {
    world.pickups = world.pickups.filter(item => item.type === 'star')
    if (w.event === 'supply' || w.event === 'night') {
      const drops = w.event === 'supply' ? ['shield', 'speed', 'gold'] as const : ['gear', 'gear'] as const
      for (const type of drops) {
        world.pickups.push({ ...starSite(world, w, random), type, ready: world.time + 6 })
      }
    }
    if (w.event === 'whale') {
      world.pickups.push({ x: 14.2, z: 0, type: 'gold', ready: world.time + 10 })
    }
  }
  if (w.event === 'whale') {
    for (const p of world.players) {
      if (p.y < .4 || !onWhale(p, previous)) continue
      if (w.age >= 26.5) {
        p.x = 8
        p.z = 0
      } else {
        p.x += w.ferry.x - previous.ferry.x
        p.z += w.ferry.z - previous.ferry.z
      }
    }
  }
}

function resolveBumps(world: World, w: Weather) {
  const { owner } = world.contest
  const hits = new Map<Player, { striker: Player | null, range: number }>()
  for (const striker of world.players) {
    if (!striker.online || !striker.hp || striker.hook >= 0 || striker.dash <= world.time) continue
    // 所有人移动后再选择最近的目标。追冠者只撞持冠者，其他人不消耗冲刺。
    let target: Player | undefined
    let range = .97
    for (const p of world.players) {
      if (owner && owner !== striker.id && p.id !== owner) continue
      if (!p.hp || !p.online || p === striker || p.hook >= 0 || Math.abs(p.y - striker.y) > .94 ||
        p.shield > world.time || p.dash > world.time) continue
      const d = distance(p, striker)
      if (d > range || (d === range && target && target.id < p.id)) continue
      target = p
      range = d
    }
    if (!target) continue
    const hit = hits.get(target)
    if (!hit || range < hit.range) hits.set(target, { striker, range })
    else if (range === hit.range) hit.striker = null
  }
  // 同一对象每步只承受一次撞击。等距争夺抵消，保留原有归属。
  for (const [p, { striker }] of hits) {
    if (!striker) continue
    if (owner === p.id) grantCrown(world, striker)
    const next = { x: p.x + Math.sin(striker.yaw) * .57, z: p.z + Math.cos(striker.yaw) * .57 }
    if (ground(world, next, w) < p.y + .25) {
      p.x = next.x
      p.z = next.z
      p.vy = 3
    }
    striker.dash = world.time
  }
}

export function advance(world: World, inputs: Map<number, Input>, random = Math.random) {
  if (world.phase === 'win' || world.phase === 'lost') return
  const previous = weatherAt(world)
  world.time = Math.round(world.time / STEP + 1) * STEP
  if (world.time < 0) return
  const w = weatherAt(world)
  updateWeather(world, w, previous, random)
  // 同一步先按原有身份激活技能，再统一移动、碰撞和计分。
  for (const p of world.players) {
    if (!p.online) continue
    // 接星人已站在金圈里时，当步结算，短暂保留轨迹供各端播放。
    if (!p.star && p.relay && world.time - p.relay.at > RELAY_TIME) delete p.relay
    const input = inputs.get(p.id) ?? idle
    if (input.emote && p.emoteEnd - world.time < 1.6) {
      p.emote = input.emote
      p.emoteEnd = world.time + 2.3
    }
    if (p.hp && input.use) use(world, p, w)
  }
  for (const p of world.players) move(world, p, inputs.get(p.id) ?? idle, w)
  resolveBumps(world, w)
  const runners: Player[] = []
  for (const p of world.players) {
    if (!p.online) continue
    if (!p.hp) {
      p.y = ground(world, p, w)
      continue
    }
    if (p.y < w.water - .05 && w.water > 0 && world.time >= p.shield) p.wet += STEP
    else p.wet = Math.max(0, p.wet - STEP * 1.5)
    if (p.y < -1.45 || p.wet >= WET_LIMIT) hurt(world, p)
    else if (p.y >= -.12) runners.push(p)
  }

  if (world.phase !== 'play') return
  if (world.mode !== 'rescue') return resolveContest(world, runners)
  // 先处理完所有人的传星和移动，再结算金圈。最后一帧接力也不受座位顺序影响。
  for (const p of runners) reward(world, p, w, random)
  const alive = world.players.some(p => p.online && p.hp)
  if (alive && world.time < LENGTH) return
  world.phase = alive && world.total >= world.goal ? 'win' : 'lost'
  // 终场只取一次名单，后续入退房、掉线和动画延迟都不会改变成绩或合影。
  world.rescueResults = world.players.filter(p => p.online)
    .map(({ participantId, name, animal, bot, score, saves, passes }) =>
      ({ participantId, name, animal, bot, score, saves, passes }))
}

function nearest<T extends Point>(p: Point, points: T[]) {
  return points.sort((a, b) => distance(p, a) - distance(p, b))[0]
}

// 练习伙伴会先救人，再运星。最后三颗需要玩家亲自完成。
export function botInput(world: World, p: Player): Input {
  if (!p.hp || world.time < 0) return idle
  if (world.mode !== 'rescue') return contestBot(world, p)
  const w = weatherAt(world)
  const down = nearest(p, world.players.filter(other => other.online && !other.hp))
  const stars = world.pickups.filter(item => world.time >= item.ready && floorY(item, w) >= 0
    && item.type !== 'gold' && item.type !== 'speed' && item.type !== 'shield')
  const bank = p.star && world.total + p.star <= Math.min(lightProgress(world).target, world.goal - 3)
  let target: Point | undefined = down ?? (bank ? dock : !p.star ? nearest(p, stars) : undefined)
  if (down && distance(p, down) < 1.8) return { ...idle, use: true }
  if (w.event === 'tide' && w.active && !down) {
    target = nearest(p, highGround.map(i => hexes[i]!))
  }
  target ??= hexes[(p.id * 3 + Math.floor(world.time / 6)) % hexes.length]!
  let dir = normalize(target.x - p.x, target.z - p.z)
  const obstacle = ground(world, { x: p.x + dir.x * .85, z: p.z + dir.z * .85 }, w)
  if (obstacle < -1) dir = normalize(-p.x, -p.z)
  const jump = obstacle > p.y + .25 || p.wet > .35
  return { x: dir.x * .68, z: dir.z * .68, jump }
}
