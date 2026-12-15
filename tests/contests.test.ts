import { describe, expect, it } from 'vitest'
import { STEP, hexes } from '../src/game/archipelago'
import { crownSeconds, gate, gateCount, highGate, roundSeconds, type Mode } from '../src/game/contests'
import { advance, botInput, chooseMode, idle, lobby, release, seat, startRound } from '../src/game/party'
import { practice } from '../src/party/session'

function begin(mode: Mode) {
  const world = lobby(mode)
  seat(world, '船长', 'penguin')
  seat(world, '兔子', 'bunny')
  startRound(world, () => .3)
  world.time = 0
  return { world, one: world.players[0]!, two: world.players[1]! }
}

describe('皇冠追逐', () => {
  it.each([false, true])('同一帧按下护冠和冲刺时，先结算护冠，反向排列 %s', reverse => {
    const { world, one, two } = begin('crown')
    world.time = 8
    world.contest.owner = two.id
    Object.assign(one, { x: -.9, z: 0 })
    Object.assign(two, { x: 0, z: 0 })
    if (reverse) world.players.reverse()
    advance(world, new Map([
      [one.id, { x: 1, z: 0, dash: true }],
      [two.id, { ...idle, use: true }],
    ]))
    expect(world.contest.owner).toBe(two.id)
    expect(two.shield).toBeCloseTo(world.time + 1.35)
    expect(two.nextSkill).toBeCloseTo(world.time + 8)
    expect(two.boost).toBeLessThan(world.time)
    expect([one.score, two.score]).toEqual([0, 1])
  })

  it.each([false, true])('两人同时撞向持冠者，由移动后距离更近者夺冠，反向排列 %s', reverse => {
    const { world, one, two } = begin('crown')
    const three = seat(world, '小猫', 'cat')!
    world.time = 8
    world.contest.owner = two.id
    Object.assign(one, { x: -1.2, z: 0 })
    Object.assign(two, { x: 0, z: 0 })
    Object.assign(three, { x: .85, z: 0 })
    if (reverse) world.players.reverse()
    advance(world, new Map([
      [one.id, { x: 1, z: 0, dash: true }],
      [three.id, { x: -1, z: 0, dash: true }],
    ]))
    expect(world.contest.owner).toBe(three.id)
    expect([one.score, two.score, three.score]).toEqual([0, 0, 1])
    expect(two.x).toBeCloseTo(-.57)
    expect(three.dash).toBe(world.time)
    expect(one.dash).toBeGreaterThan(world.time)
  })

  it('等距争冠时保持原归属，双方冲刺方向不改变结果', () => {
    const { world, one, two } = begin('crown')
    const three = seat(world, '小猫', 'cat')!
    world.time = 8
    world.contest.owner = two.id
    Object.assign(one, { x: -1, z: 0 })
    Object.assign(two, { x: 0, z: 0 })
    Object.assign(three, { x: 1, z: 0 })
    advance(world, new Map([
      [one.id, { x: 1, z: 0, dash: true }],
      [three.id, { x: -1, z: 0, dash: true }],
    ]))
    expect(world.contest.owner).toBe(two.id)
    expect(two.x).toBe(0)
    expect(two.score).toBe(1)
  })

  it('碰到皇冠后开始累计，冲刺不能穿透护盾，保护结束才能抢冠', () => {
    const { world, one, two } = begin('crown')
    Object.assign(one, hexes[9])
    two.x = .9
    two.z = 0
    advance(world, new Map())
    expect(world.contest.owner).toBe(one.id)
    expect(one.score).toBe(1)
    const dash = new Map([[two.id, { x: -1, z: 0, dash: true }]])
    advance(world, dash)
    expect(world.contest.owner).toBe(one.id)
    world.time = 5
    advance(world, dash)
    expect(world.contest.owner).toBe(two.id)
    expect([one.score, two.score]).toEqual([2, 1])
    world.time = 10
    advance(world, new Map([[two.id, { ...idle, use: true }]]))
    expect(two.shield).toBeGreaterThan(11)
    const ready = two.nextSkill
    advance(world, new Map([[two.id, { ...idle, use: true }]]))
    expect(two.nextSkill).toBe(ready)
  })

  it('持冠者掉落就归还皇冠，断线也能释放，不会丢失全部生命', () => {
    const { world, one } = begin('crown')
    world.contest.owner = one.id
    Object.assign(one, { x: 21, y: -2 })
    advance(world, new Map())
    expect(world.contest.owner).toBe(0)
    expect(one.hp).toBe(3)
    world.contest.owner = one.id
    one.online = false
    release(world, one)
    expect(world.contest.owner).toBe(0)
  })

  it('持冠者可以踩箭头短暂加速，离开后恢复较慢的步速', () => {
    const { world, one } = begin('crown')
    world.contest.owner = one.id
    Object.assign(one, hexes[3])
    advance(world, new Map())
    expect(one.boost).toBeGreaterThan(1)
    Object.assign(one, { x: -3, z: 0 })
    const run = new Map([[one.id, { x: 1, z: 0 }]])
    for (let i = 0; i < 12; i++) advance(world, run)
    expect(one.vx).toBeGreaterThan(5)
    world.time = 2
    for (let i = 0; i < 12; i++) advance(world, run)
    expect(one.vx).toBeLessThan(4)
  })

  it('累计持有三十秒提前结束，结算不会随退房或重复指令改变', () => {
    const { world, one } = begin('crown')
    world.contest.owner = one.id
    one.score = crownSeconds / STEP - 1
    advance(world, new Map())
    expect(world.phase).toBe('win')
    world.players.shift()
    advance(world, new Map())
    expect(world.contest.results[0]).toMatchObject({ rank: 1, name: '船长', score: crownSeconds / STEP })
    expect(chooseMode(world, 'rescue')).toBe(true)
    expect(world.phase).toBe('lobby')
    expect(world.contest.results).toHaveLength(0)
    expect(world.crates.length).toBeGreaterThan(0)
  })

  it('同名补位玩家不能继承冠军，下一局保留自己的参赛编号', () => {
    const { world, one } = begin('crown')
    world.contest.owner = one.id
    one.score = crownSeconds / STEP - 1
    advance(world, new Map())
    world.players.shift()
    const newcomer = seat(world, one.name, one.animal)!
    expect(newcomer.id).toBe(one.id)
    expect(newcomer.participantId).not.toBe(one.participantId)
    expect(world.contest.results[0]!.participantId).toBe(one.participantId)
    expect(chooseMode(world, 'paint')).toBe(true)
    startRound(world)
    expect(world.players[1]!.participantId).toBe(newcomer.participantId)
    expect(seat(world, '第三人', 'cat')!.participantId).toBeGreaterThan(newcomer.participantId)
  })
})

describe('彩岛争夺', () => {
  it('踩地和泼彩改变所有权，每秒按现有地块结算，离开清除领地', () => {
    const { world, one, two } = begin('paint')
    Object.assign(one, hexes[9])
    Object.assign(two, hexes[0])
    const action = new Map([[one.id, { ...idle, use: true }]])
    advance(world, action)
    expect(world.contest.tiles.filter(id => id === one.id)).toHaveLength(7)
    expect(one.score).toBe(0)
    world.time = 1 - STEP
    Object.assign(two, hexes[8])
    advance(world, action)
    expect([one.score, two.score]).toEqual([6, 2])
    expect(one.splash).toBe(STEP)
    two.online = false
    release(world, two)
    expect(world.contest.tiles).not.toContain(two.id)
  })

  it('同一步同时占地保持原色，结算允许并列', () => {
    const { world, one, two } = begin('paint')
    Object.assign(one, hexes[9])
    Object.assign(two, hexes[9])
    world.time = roundSeconds.paint - STEP
    advance(world, new Map())
    expect(world.contest.tiles[9]).toBe(0)
    expect(world.contest.results.map(r => r.rank)).toEqual([1, 1])
  })
})

describe('云环竞速', () => {
  it('不能跳环或重复过环，高环必须离地，掉落重回上一个检查点', () => {
    const { world, one } = begin('race')
    expect(world.contest.gates).toHaveLength(gateCount)
    Object.assign(one, gate(world, 1))
    advance(world, new Map())
    expect(one.score).toBe(0)
    Object.assign(one, gate(world, 0))
    advance(world, new Map())
    advance(world, new Map())
    expect(one.score).toBe(1)
    Object.assign(one, { x: 21, y: -2 })
    advance(world, new Map())
    expect(one).toMatchObject(gate(world, 0)!)
    Object.assign(one, gate(world, 1), { y: 0 })
    advance(world, new Map())
    expect(highGate(one.score)).toBe(true)
    Object.assign(one, gate(world, 2))
    advance(world, new Map())
    expect(one.score).toBe(2)
    Object.assign(one, { y: .95 })
    advance(world, new Map())
    expect(one.score).toBe(3)
  })

  it('第一位到达即结算，重赛清零，开赛后拒绝切换模式', () => {
    const { world, one } = begin('race')
    expect(chooseMode(world, 'crown')).toBe(false)
    one.score = gateCount - 1
    Object.assign(one, gate(world, one.score))
    advance(world, new Map())
    expect(world.contest.results[0]).toMatchObject({ id: one.id, score: gateCount })
    expect(world.phase).toBe('win')
    expect(startRound(world)).toBe(true)
    expect(world.mode).toBe('race')
    expect(world.players.every(p => p.score === 0)).toBe(true)
    expect(world.contest.results).toHaveLength(0)
  })
})

it.each(['crown', 'paint', 'race'] as const)('%s 练习有三名电脑对手，按正式规则比完全程', mode => {
  const session = practice({ name: '小猫', animal: 'cat', mode })
  const { game } = session
  expect(game.players.filter(p => p.bot)).toHaveLength(3)
  expect(game.pickups).toHaveLength(0)
  const owners = new Set<number>()
  while (game.phase === 'play' && game.time < roundSeconds[mode] + 1) {
    session.update(STEP, () => idle)
    if (game.contest.owner) owners.add(game.contest.owner)
  }
  expect(game.phase).toBe('win')
  expect(game.contest.results).toHaveLength(4)
  expect(game.contest.results[0]!.bot).toBe(true)
  expect(game.contest.results[0]!.score).toBeGreaterThan(0)
  if (mode === 'crown') expect(owners.size).toBeGreaterThan(1)
  if (mode === 'race') expect(game.contest.results[0]!.score).toBe(gateCount)
})

it('八人同场每步都是有效坐标，超时照常结算', () => {
  const game = lobby('race')
  for (let i = 0; i < 8; i++) seat(game, '海盐' + i, 'chick')
  startRound(game)
  game.time = roundSeconds.race - STEP
  advance(game, new Map(game.players.map(p => [p.id, botInput(game, p)])))
  expect(game.players.every(p => Number.isFinite(p.x + p.y + p.z))).toBe(true)
  expect(game.contest.results).toHaveLength(8)
})
