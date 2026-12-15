import { LENGTH, SIDE, STEP, distance, hexes, normalize, tileAt, type Point } from './archipelago.js'
import type { Input, Player, World } from './party.js'

export const modes = ['rescue', 'crown', 'paint', 'race'] as const
export type Mode = typeof modes[number]
export const roundSeconds = { rescue: LENGTH, crown: 90, paint: 75, race: 90 }
export const crownSeconds = 30
export const course = [7, 0, 5, 2, 11, 18, 13, 16]
export const windPads = [3, 6, 12, 15].map(i => hexes[i]!)
export const laps = 2
export const gateCount = course.length * laps
export const highGate = (passed: number) => passed % 4 === 2

export interface Standing {
  id: number
  participantId: number
  name: string
  bot: boolean
  score: number
  rank: number
}

export interface Contest {
  owner: number
  tiles: number[]
  gates: number[]
  results: Standing[]
}

export function contest(mode: Mode, random = Math.random): Contest {
  const gates: number[] = []
  if (mode === 'race') {
    // 每局随机起点和方向。所有人沿同一条路线跑两圈，第二圈可以预判弯道。
    const first = Math.floor(random() * course.length)
    const step = random() < .5 ? -1 : 1
    for (let i = 0; i < gateCount; i++) {
      gates.push(course[(first + step * i + gateCount) % course.length]!)
    }
  }
  return { owner: 0, tiles: mode === 'paint' ? hexes.map(() => 0) : [], gates, results: [] }
}

export function standings(world: World): Standing[] {
  const sorted = world.players.filter(p => p.online).sort((a, b) => b.score - a.score || a.id - b.id)
  let rank = 0
  return sorted.map(({ id, participantId, name, bot, score }, index) => {
    if (sorted[index - 1]?.score !== score) rank = index + 1
    return { id, participantId, name, bot, score, rank }
  })
}

export function gate(world: World, passed: number) {
  const index = world.contest.gates[passed]
  return index === undefined ? undefined : hexes[index]
}

export function relinquish(world: World, p: Player) {
  if (world.contest.owner === p.id) world.contest.owner = 0
  // 断线或退房时释放地块，后续拿到同一座位的新玩家不能继承地盘。
  if (!p.online && world.mode === 'paint') {
    world.contest.tiles = world.contest.tiles.map(owner => owner === p.id ? 0 : owner)
  }
}

export function grantCrown(world: World, p: Player) {
  world.contest.owner = p.id
  p.shield = world.time + 1.6
  p.boost = world.time
}

export function ability(world: World, p: Player) {
  if (world.mode === 'crown') return world.contest.owner === p.id ? 'guard' : 'chase'
  return world.mode === 'paint' ? 'splash' : 'gust'
}

export function activate(world: World, p: Player) {
  if (p.nextSkill > world.time || tileAt(p) < 0) return
  const skill = ability(world, p)
  if (skill === 'guard' && p.shield > world.time) return
  p.nextSkill = world.time + (skill === 'splash' ? 10 : 8)
  if (skill === 'guard') p.shield = Math.max(p.shield, world.time + 1.35)
  else if (skill === 'splash') p.splash = world.time
  else p.boost = world.time + (skill === 'chase' ? 1.24 : 1.65)
}

function paint(world: World, runners: Player[]) {
  const tiles = world.contest.tiles
  const claims = new Map<number, number>()
  const claim = (index: number, id: number) => {
    // 同一步两人抢同一格则保持原色，避免总由最后处理的座位获利。
    const other = claims.get(index)
    claims.set(index, other === undefined || other === id ? id : 0)
  }
  for (const p of runners) {
    const index = tileAt(p)
    if (index < 0) continue
    if (p.y <= .1) claim(index, p.id)
    if (p.splash === world.time) {
      hexes.forEach((tile, i) => {
        if (distance(tile, hexes[index]!) < SIDE + .01) claim(i, p.id)
      })
    }
  }
  for (const [tile, id] of claims) if (id) tiles[tile] = id
  if (world.time > 0 && Number.isInteger(world.time)) {
    for (const p of world.players) if (p.online) p.score += tiles.filter(id => id === p.id).length
  }
}

export function resolveContest(world: World, runners: Player[]) {
  let finished = world.time >= roundSeconds[world.mode]
  if (world.mode === 'crown') {
    for (const p of runners) {
      if (p.y < .3 && windPads.some(point => distance(p, point) < 1.13)) p.boost = world.time + 1.25
    }
    if (!world.contest.owner) {
      const center = hexes[9]!
      const nearest = runners.filter(p => distance(p, center) < 1 && p.y < 1.3)
        .sort((a, b) => distance(a, center) - distance(b, center) || a.id - b.id)[0]
      if (nearest) grantCrown(world, nearest)
    }
    // 持冠时长按模拟步累计，和帧率、网络快照频率无关。
    const holder = runners.find(p => p.id === world.contest.owner)
    if (holder && world.time > 0 && ++holder.score >= crownSeconds / STEP) finished = true
  } else if (world.mode === 'paint') {
    paint(world, runners)
  } else {
    for (const p of runners) {
      const next = gate(world, p.score)
      if (!next || distance(p, next) > 1.24 || (highGate(p.score) && p.y < .68)) continue
      p.score++
      p.boost = Math.max(p.boost, world.time + .64)
      if (p.score === gateCount) finished = true
    }
  }
  if (finished) {
    // 保留终场时的排序和昵称，先离开的玩家也留在本局成绩单上。
    world.contest.results = standings(world)
    world.phase = 'win'
  }
}

export function contestBot(world: World, p: Player): Input {
  const { time, mode, contest } = world
  let target: Point = hexes[9]!
  let dash = false, jump = false, use = false
  let speed = .55 + p.id * .045
  if (mode === 'race') {
    speed = .28 + p.id * .045
    target = gate(world, p.score) ?? target
    const d = distance(p, target)
    jump = highGate(p.score) && d < 2.12
    use = d > 4 && (p.id + p.score) % 3 === 0
    dash = d > 4.5 && !highGate(p.score) && (p.id + p.score) % 4 === 0
  } else if (mode === 'paint') {
    const tile = tileAt(p)
    const value = (i: number) => distance(p, hexes[i]!) + (contest.tiles[i] === p.id ? 12 : 0)
      + (tile === i ? 6 : 0) + 1.75 * Math.sin(i * 13 + p.id * 2 + Math.floor(time / 3))
    let best = 0
    for (let i = 1; i < hexes.length; i++) if (value(i) < value(best)) best = i
    target = hexes[best]!
    use = time > p.id * 1.5 && (Math.floor(time) + p.id) % 5 === 0
    dash = distance(p, target) > 5
  } else if (contest.owner === p.id) {
    const rivals = world.players.filter(q => q.id !== p.id && q.online)
    const clearance = (point: Point) => Math.min(20, ...rivals.map(q => distance(q, point)))
    const escape = (point: Point) => clearance(point) - distance(point, p) * .37 - distance(point, hexes[9]!) * .12
      + (windPads.includes(point) && distance(point, p) > 2.9 ? 2.1 : 0)
    for (const h of hexes) if (escape(h) > escape(target)) target = h
    speed = .93
    use = clearance(p) < 2.1 && p.shield <= time
  } else {
    const owner = world.players.find(q => q.id === contest.owner)
    if (owner) {
      const d = distance(p, owner)
      dash = d < 2.48 && owner.shield <= time && (time + p.id * .42) % 1.7 < .6
      // 几名追兵分开包抄，临近出手时才对准持冠者。
      target = dash ? owner : { x: owner.x + .94 * Math.cos(p.id * 2.1), z: owner.z + .94 * Math.sin(p.id * 2.1) }
      use = d > 5
      speed = .87
    }
  }
  const dir = normalize(target.x - p.x, target.z - p.z)
  return { x: dir.x * speed, z: dir.z * speed, dash, jump, use }
}
