export const animals = ['penguin', 'bunny', 'chick', 'cat', 'rilakkuma', 'kiiroitori'] as const
export type Animal = typeof animals[number]
export const emotes = ['heart', 'laugh', 'help', 'wave'] as const
export type Emote = typeof emotes[number]
export const events = ['twister', 'tide', 'cracks', 'night', 'supply', 'whale'] as const
export type EventName = typeof events[number]
export type Point = { x: number, z: number }

export const STEP = 1 / 30
export const WAVE = 30
export const LENGTH = WAVE * events.length
export const LIMIT = 8
export const RADIUS = 2.2
export const SIDE = RADIUS * Math.sqrt(3)
export const dock = { x: 0, z: -5.25 }

export const hexes: Point[] = []
for (let r = -2; r <= 2; r++) {
  for (let q = Math.max(-2, -r - 2); q <= Math.min(2, 2 - r); q++) {
    hexes.push({ x: SIDE * (q + r * .5), z: 1.5 * RADIUS * r })
  }
}
export const posts = [4, 5, 12, 15, 17].map(i => hexes[i]!)
export const crateSpawns = [8, 10, 13, 14]
export const highGround = [0, 1, 2, 7, 9, 11, 16, 18]

export function distance(a: Point, b: Point) {
  return Math.hypot(a.x - b.x, a.z - b.z)
}

export function tileAt({ x, z }: Point) {
  for (let i = 0; i < hexes.length; i++) {
    const tile = hexes[i]!
    const dx = Math.abs(x - tile.x)
    const dz = Math.abs(z - tile.z)
    if (dx <= SIDE / 2 + .001 && dx / Math.sqrt(3) + dz <= RADIUS + .001) return i
  }
  return -1
}

export interface Weather {
  event: EventName | 'calm'
  wave: number
  age: number
  active: boolean
  cleared: boolean
  canHook: boolean
  intensity: number
  broken: number[]
  water: number
  vortex: Point
  ferry: Point
}

interface Timeline {
  phase: 'lobby' | 'play' | 'win' | 'lost'
  time: number
  schedule: EventName[]
  cracks: number[]
  repaired: number
}

export function weatherAt(world: Timeline): Weather {
  const time = Math.max(0, world.time)
  const wave = Math.min(events.length - 1, Math.floor(time / WAVE))
  const age = time - wave * WAVE
  const event = world.phase === 'play' && world.time >= 0 ? world.schedule[wave] ?? 'calm' : 'calm'
  const cleared = age >= 26
  const active = age >= 6 && !cleared
  const intensity = Math.max(0, Math.min(1, (age - 5) / 2, (27 - age) / 2))
  const tide = event === 'tide' ? intensity : 0
  // 鲸鱼先靠岸，带乘客绕到外侧的金星，再返回东岸。
  const voyage = Math.max(0, Math.min(1, (age - 8) / 14))
  return {
    event, wave, age, active, intensity, cleared,
    canHook: event === 'twister' && !cleared,
    broken: event === 'cracks' ? world.cracks : [],
    water: -2.3 + tide * 2.97,
    vortex: { x: 4.7 * Math.cos(age * .62), z: 3.9 * Math.sin(age * .62) },
    ferry: { x: 11.05 + 3.15 * Math.sin(voyage * Math.PI), z: -1.7 * Math.sin(voyage * 2 * Math.PI) },
  }
}

export function tileY(i: number, w: Weather) {
  if (i < 0) return -10
  if (w.broken.includes(i)) return -9 * w.intensity ** 3
  if (w.event === 'tide' && highGround.includes(i)) return .98 * w.intensity
  return 0
}

export function onWhale(p: Point, w: Weather) {
  return w.event === 'whale' && w.age < 27 && Math.hypot((p.x - w.ferry.x) / 1.95, (p.z - w.ferry.z) / 1.26) < 1
}

export function floorY(p: Point, w: Weather) {
  return onWhale(p, w) ? .48 : tileY(tileAt(p), w)
}

export function normalize(x: number, z: number): Point {
  const divisor = Math.max(1, Math.hypot(x, z))
  return { x: x / divisor, z: z / divisor }
}

export function shuffled<T>(items: readonly T[], random: () => number): T[] {
  const bag = [...items]
  for (let i = bag.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1))
    ;[bag[i], bag[j]] = [bag[j]!, bag[i]!]
  }
  return bag
}
