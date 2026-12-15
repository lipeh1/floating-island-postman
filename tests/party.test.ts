import { expect, it } from 'vitest'
import { events, posts, dock, LENGTH, STEP, WAVE, hexes, tileAt, tileY, weatherAt, type EventName } from '../src/game/archipelago'
import { advance, botInput, idle, interaction, lobby, seat, startRound, type Input, type World } from '../src/game/party'

const fixed = () => .52
function play(event: EventName = 'supply') {
  const world = lobby()
  seat(world, '棉花', 'cat')
  seat(world, '羽毛', 'bunny')
  startRound(world, fixed)
  world.schedule = [event, ...events.filter(e => e !== event)]
  world.time = -STEP
  step(world)
  return world
}
function step(world: World, input: Input = idle, count = 1) {
  const controls = new Map([[1, input]])
  for (let i = 0; i < count; i++) advance(world, controls, fixed)
}

it('倒计时后开局，事件每局各一次，结算只发生一次，支持重开', () => {
  const g = lobby()
  expect(startRound(g)).toBe(false)
  seat(g, '团子', 'penguin')
  startRound(g)
  expect(startRound(g)).toBe(false)
  expect(new Set(g.schedule)).toEqual(new Set(events))
  step(g, { x: 1, z: 0 }, 80)
  expect(g.players[0]!.x).toBe(0)
  g.time = LENGTH - STEP
  g.total = g.goal
  step(g)
  expect(g.phase).toBe('win')
  const end = structuredClone(g)
  step(g, { x: 1, z: 0 })
  expect(g).toEqual(end)
  startRound(g)
  expect(g.total).toBe(0)
  expect(g.round).toBe(2)
  g.time = LENGTH - STEP
  step(g)
  expect(g.phase).toBe('lost')
})

it.each(['win', 'lost'])('救援结算 %s 固定合影和成绩名单，换人不改写，重开清空', phase => {
  const game = play()
  game.time = LENGTH - STEP
  if (phase === 'win') game.total = game.goal
  const first = game.players[0]!
  Object.assign(first, { passes: 2, saves: 3, score: 5 })
  step(game)
  expect(game.phase).toBe(phase)
  game.players.shift()
  first.score = 0
  const newcomer = seat(game, first.name, 'chick')!
  expect(game.rescueResults).toHaveLength(2)
  expect(game.rescueResults[0]).toMatchObject({
    participantId: first.participantId, animal: first.animal, score: 5, passes: 2, saves: 3,
  })
  expect(game.rescueResults.some(p => p.participantId === newcomer.participantId)).toBe(false)
  startRound(game)
  expect(game.rescueResults).toHaveLength(0)
})

it('19 块六角草地覆盖中心与邻边，岛外会掉落，倒地能扶起', () => {
  expect(hexes).toHaveLength(19)
  hexes.forEach((point, i) => expect(tileAt(point)).toBe(i))
  expect(tileAt({ x: 20, z: 2 })).toBe(-1)
  const g = play()
  const [p, friend] = [g.players[0]!, g.players[1]!]
  Object.assign(p, { x: 18, hp: 1, star: 1 })
  step(g, idle, 20)
  expect([p.hp, p.star]).toEqual([0, 0])
  expect(g.phase).toBe('play')
  advance(g, new Map([[2, { ...idle, use: true }]]))
  expect(p.hp).toBe(2)
  expect(friend.saves).toBe(1)
  friend.hp = p.hp = 0
  step(g)
  expect(g.phase).toBe('lost')
})

it('星星只供一人拾取和交付，齿轮会修复停电的灯塔', () => {
  const g = play('night')
  g.time = 7
  const gear = g.pickups.find(s => s.type === 'gear')!
  for (const p of g.players) Object.assign(p, { x: gear.x, z: gear.z })
  step(g)
  expect(g.players.map(p => p.star)).toEqual([2, 0])
  Object.assign(g.players[0]!, dock)
  step(g, idle, 2)
  expect(g.repaired).toBe(1)
  expect(g.total).toBe(2)
  expect(g.players[0]!.score).toBe(2)
})

it('接力只传一次，到达金圈才加成，另一位队友不能继续传送或重复得分', () => {
  const g = play()
  const [one, two] = [g.players[0]!, g.players[1]!]
  const three = seat(g, '小浪', 'chick')!
  g.pickups = []
  Object.assign(one, { x: 0, z: 3, star: 1 })
  Object.assign(two, { x: 0, z: -.5 })
  Object.assign(three, { x: 0, z: -3.5 })
  const input = new Map(g.players.map(p => [p.id, { ...idle, use: true }]))
  for (let i = 0; i < 4; i++) advance(g, input)
  expect(g.players.map(p => p.star)).toEqual([0, 1, 0])
  expect(g.players.map(p => p.passes)).toEqual([1, 0, 0])
  expect(two.relay?.from).toBe(one.name)
  expect(g.total).toBe(0)
  Object.assign(two, dock)
  step(g, idle, 15)
  expect(two.relay).toBeUndefined()
  expect(two.score).toBe(1)
  expect(g.total).toBe(2)
  expect(three.star).toBe(0)
})

it('最后一帧往金圈里传星，无论哪一方是房主都能点亮第六盏灯', () => {
  for (const sender of [0, 1]) {
    const g = play()
    g.time = LENGTH - STEP
    g.total = g.goal - 2
    g.pickups = []
    const runner = g.players[sender]!
    const partner = g.players[1 - sender]!
    Object.assign(runner, { x: 0, z: -1.42, star: 1 })
    Object.assign(partner, dock)
    advance(g, new Map([[runner.id, { ...idle, use: true }]]))
    expect(g.phase).toBe('win')
    expect(partner.score).toBe(1)
    expect(runner.passes).toBe(1)
    expect(g.total).toBe(g.goal)
  }
})

it('抢传时只接一颗，金星的接力加成不超过本场上限，齿轮仍可修灯', () => {
  const g = play('night')
  const [one, two] = [g.players[0]!, g.players[1]!]
  const three = seat(g, '小浪', 'chick')!
  g.pickups = []
  Object.assign(one, { x: 0, z: 1, star: 2 })
  Object.assign(two, { x: .5, z: 1, star: 3 })
  Object.assign(three, { x: 0, z: -2 })
  const input = new Map([1, 2].map(id => [id, { ...idle, use: true }]))
  advance(g, input)
  expect(g.players.map(p => p.star)).toEqual([0, 3, 2])
  Object.assign(three, dock)
  step(g)
  expect(g.repaired).toBe(1)
  expect(g.total).toBe(3)
  Object.assign(two, { x: 0, z: -1.4 })
  advance(g, input)
  expect(g.total).toBe(g.goal / 6)
  expect(three.score).toBe(5)
  expect(two.passes).toBe(1)
})

it('传星排除离线、电脑、后方、搬箱和手上有星的玩家，优先救人，落水后不会保留加成', () => {
  const g = play()
  g.pickups = []
  const [p, q] = [g.players[0]!, g.players[1]!]
  Object.assign(p, { x: 0, z: 1, star: 1 })
  Object.assign(q, { x: 0, z: 0 })
  const action = () => interaction(g, p, weatherAt(g)).kind
  const base = { ...q }
  for (const props of [{ online: false }, { bot: true }, { z: 2 }, { z: -5 }, { star: 3 }, { hook: 1 }]) {
    Object.assign(q, base, props)
    expect(action()).not.toBe('pass')
  }
  Object.assign(q, base)
  g.crates[0]!.owner = q.id
  expect(action()).not.toBe('pass')
  g.crates[0]!.owner = 0
  q.hp = 0
  expect(action()).toBe('revive')
  step(g, { ...idle, use: true })
  expect(p.passes).toBe(0)
  expect(p.saves).toBe(1)
  expect(action()).toBe('pass')
  step(g, { ...idle, use: true })
  Object.assign(q, { x: 18, shield: -1 })
  step(g, idle, 20)
  expect(q.star).toBe(0)
  expect(q.relay).toBeUndefined()
  expect(g.total).toBe(0)
})

it('拾箱、放下、跳跃、冲刺有实际效果，涨潮时站上箱子不会失去爱心', () => {
  const g = play('tide')
  const p = g.players[0]!
  const c = g.crates[0]!
  Object.assign(p, { x: c.x + 1, z: c.z })
  step(g, { ...idle, use: true })
  expect(c.owner).toBe(p.id)
  p.z = -1
  step(g, { ...idle, use: true })
  expect(c.owner).toBe(0)
  expect(c.z).toBe(-1)
  g.time = 7
  step(g, idle, 92)
  expect(p.y).toBeGreaterThan(1)
  expect(p.hp).toBe(3)
  step(g, { ...idle, jump: true, dash: true })
  expect(p.vy).toBeGreaterThan(0)
  expect(p.nextDash).toBeGreaterThan(g.time)
  const release = p.nextDash
  step(g, { ...idle, dash: true }, 8)
  expect(p.nextDash).toBe(release)
  Object.assign(p, { x: -3, y: 0, z: 0, vy: 0, vz: 0 })
  step(g, idle, 82)
  expect(p.hp).toBe(2)
})

it('龙卷风能吹人，系在桩上可以抵抗，跳跃解除系绳', () => {
  const g = play('twister')
  g.time = 7
  const p = g.players[0]!
  Object.assign(p, posts[0])
  expect(interaction(g, p, weatherAt(g)).kind).toBe('hook')
  step(g, { ...idle, use: true })
  step(g, idle, 30)
  expect(p).toMatchObject(posts[0]!)
  step(g, { ...idle, jump: true })
  expect(p.hook).toBe(-1)
  expect(Math.abs(p.vx) + Math.abs(p.vz)).toBeGreaterThan(0)
})

it('预警时能抓桩，风停的同一帧自动松绳并允许传星', () => {
  const g = play('twister')
  const p = g.players[0]!
  const q = g.players[1]!
  Object.assign(p, posts[0], { star: 1 })
  Object.assign(q, { x: p.x * .7 + dock.x * .3, z: p.z * .7 + dock.z * .3 })
  expect(interaction(g, p, weatherAt(g)).kind).toBe('hook')
  step(g, { ...idle, use: true })
  expect(p.hook).toBe(0)
  g.time = 26 - STEP
  expect(interaction(g, p, weatherAt(g)).kind).toBe('unhook')
  step(g, { ...idle, use: true })
  expect(g.time).toBe(26)
  expect(p).toMatchObject({ hook: -1, passes: 1, star: 0 })
  expect(q.star).toBe(1)
  g.time = 27.5
  expect(interaction(g, p, weatherAt(g)).kind).not.toBe('hook')
})

it('塌陷有预告、下沉、复原三段，中心和灯塔始终安全', () => {
  const g = play('cracks')
  expect(g.cracks).toHaveLength(6)
  for (const time of [3, 12, WAVE - 1]) {
    g.time = time
    for (const i of g.cracks) expect(tileY(i, weatherAt(g)) + 0).toBe(time === 12 ? -9 : 0)
    expect(tileY(1, weatherAt(g))).toBe(0)
    expect(tileY(9, weatherAt(g))).toBe(0)
  }
})

it('鲸鱼载客往返并带回三倍金星，空投会给出护盾和加速', () => {
  const g = play('whale')
  g.time = 7
  const p = g.players[0]!
  Object.assign(p, weatherAt(g).ferry, { y: .48 })
  step(g, idle, 8 * 30)
  expect(p.x).toBeCloseTo(14.2)
  expect(p.star).toBe(3)
  step(g, idle, 12 * 30)
  expect(p.x).toBeCloseTo(8)
  expect(p.hp).toBe(3)
  const supplies = play()
  supplies.time = 7
  for (const item of supplies.pickups.filter(s => s.type !== 'star')) {
    Object.assign(supplies.players[0]!, { x: item.x, z: item.z })
    step(supplies)
  }
  expect(supplies.players[0]!.shield).toBeGreaterThan(7)
  expect(supplies.players[0]!.boost).toBeGreaterThan(7)
})

it('完整模拟一局练习，电脑会合作但不会替玩家完成目标', () => {
  const g = lobby()
  seat(g, '海盐', 'penguin')
  seat(g, '伙伴', 'bunny', true)
  startRound(g, fixed)
  for (let i = 0; i < (LENGTH + 3) / STEP; i++) {
    advance(g, new Map([[2, botInput(g, g.players[1]!)]]), fixed)
  }
  expect(g.players[1]!.score).toBeGreaterThan(0)
  expect(g.phase).toBe('lost')
  expect(g.total).toBeLessThan(g.goal)
})

it('即使电脑带着金星被风吹进终点，也不能代送最后的三点灯火', () => {
  const g = play()
  const bot = g.players[1]!
  g.time = LENGTH - 3
  g.total = g.goal - 4
  Object.assign(bot, dock, { bot: true, star: 3 })
  step(g)
  expect(g.total).toBe(g.goal - 3)
  bot.star = 3
  step(g)
  expect(g.total).toBe(g.goal - 3)
  Object.assign(g.players[0]!, dock, { star: 3 })
  step(g)
  expect(g.total).toBe(g.goal)
})

it('每场增开一盏灯，早到的额外星可以回血，落后的队伍能补送', async () => {
  const { lightProgress } = await import('../src/game/party')
  const game = play('night')
  const player = game.players[0]!
  const quota = game.goal / 6
  Object.assign(player, dock)
  for (let i = 0; i < quota; i++) {
    player.star = 1
    step(game)
  }
  expect(lightProgress(game)).toEqual({ lit: 1, target: quota })
  player.hp = 1
  player.star = 3
  step(game)
  expect(player.hp).toBe(2)
  expect(game.total).toBe(quota)
  expect(player.score).toBe(quota + 3)
  game.time = 2 * WAVE
  expect(lightProgress(game)).toEqual({ lit: 1, target: 3 * quota })
  for (let i = 0; i < 2 * quota; i++) {
    player.star = 1
    step(game)
  }
  expect(lightProgress(game).lit).toBe(3)
})
