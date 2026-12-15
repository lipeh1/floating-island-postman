import { describe, expect, it } from 'vitest'
import { Album, frameAngle, type Shelf } from '../src/game/album'
import { Route, gates } from '../src/game/route'
import { Delivery } from '../src/game/delivery'
import { boxes, selectLetter, validateMail } from '../src/content/mail'
import { views } from '../src/content/views'

describe('采风航线', () => {
  it('转向通过每一扇门，一段只采集一次，第二次仍加速', () => {
    for (const step of [.25, 1 / 30, 1 / 120]) {
      const route = new Route()
      const events: boolean[] = []
      let elapsed = 0
      while (route.progress < 1 && elapsed < 40) {
        const upcoming = gates.find(g => g.at > route.progress)
        if (upcoming) route.steer(upcoming.lane)
        const passed = route.advance(step, 0)
        if (passed) events.push(passed.fresh)
        elapsed += step
      }
      expect(route.progress).toBe(1)
      expect([...route.captured]).toEqual(views.map(view => view.id))
      expect(events).toEqual([true, false, true, false, true, false])
      expect(elapsed).toBeLessThan(37)
    }
  })

  it('错过第一扇门仍能补拿，左右输入不会飞出航线', () => {
    const route = new Route()
    while (route.progress < .22) route.advance(.2, 0)
    expect(route.captured.size).toBe(0)
    route.steer(gates[1]!.lane)
    while (route.progress < .32) route.advance(.2, 0)
    expect([...route.captured]).toEqual(['whale'])
    for (let i = 0; i < 10; i++) route.advance(.2, -1)
    expect(route.target).toBe(-1)
    route.steer(8)
    expect(route.target).toBe(1)
  })

  it('没有采集也能抵岛', () => {
    const route = new Route()
    for (let i = 0; i < 200; i++) route.advance(.25, 0)
    expect(route.progress).toBe(1)
    expect(route.captured.size).toBe(0)
  })
})

function shelf(): Shelf {
  const entries = new Map<string, string>()
  return {
    getItem: key => entries.get(key) ?? null,
    setItem: (key, data) => { entries.set(key, data) },
  }
}

describe('邮差手册', () => {
  it('两个旧页面交错收集、盖章和修改角度时，保留收藏并且只有一次首次领取', () => {
    const storage = shelf()
    const first = new Album('beacon', storage)
    const second = new Album('beacon', storage)
    expect(first.registerStamp()).toBe(true)
    second.collect('whale')
    expect(new Album('beacon', storage).hasStamp).toBe(true)
    expect(second.registerStamp()).toBe(false)
    first.collect('sail')
    second.remember('whale', .45)
    first.collect('stars')
    const restored = new Album('beacon', storage)
    expect(restored.complete).toBe(true)
    expect(restored.angle('whale')).toBe(.45)
    expect(restored.hasStamp).toBe(true)
  })

  it('保留旧版的单条存档和角度，损坏的一张卡不影响其他收藏', () => {
    const storage = shelf()
    storage.setItem('postman:1:beacon', JSON.stringify({ stamped: true, cards: { whale: .6, sail: -99 } }))
    const album = new Album('beacon', storage)
    expect(album.hasStamp).toBe(true)
    expect(album.count).toBe(1)
    album.remember('whale', .2)
    album.collect('stars')
    const restored = new Album('beacon', storage)
    expect(restored.angle('whale')).toBe(.2)
    expect(restored.count).toBe(2)
    expect(restored.hasStamp).toBe(true)
  })

  it('飞行和取景共用收藏，刷新保留取景角度和邮戳且不会重复发奖', () => {
    const storage = shelf()
    const letter = selectLetter(null)
    const album = new Album(letter.stamp.id, storage)
    expect(album.collect('whale')).toBe(true)
    expect(album.collect('whale')).toBe(false)
    album.remember('whale', .32)
    album.remember('sail', .21)
    expect(album.count).toBe(1)
    album.registerStamp()
    const restored = new Album(letter.stamp.id, storage)
    expect(restored.angle('whale')).toBe(.32)
    expect(restored.hasStamp).toBe(true)
    const trip = new Delivery(letter, boxes, restored.hasStamp)
    trip.depart()
    trip.arrive()
    expect(trip.deliver('star').type).toBe('replay')
    restored.collect('sail')
    restored.collect('stars')
    expect(restored.complete).toBe(true)
    expect(new Album('other', storage).count).toBe(0)
  })

  it('浏览器拒绝读写或旧记录损坏时，仍能在本局收集', () => {
    const denied = () => { throw new Error('storage blocked') }
    for (const getItem of [denied, () => '{', () => '{"cards":{"whale":817,"sail":false}}']) {
      const album = new Album('beacon', { getItem, setItem: denied })
      expect(album.count).toBe(0)
      album.collect('stars')
      album.registerStamp()
      expect(album.count).toBe(1)
      expect(album.hasStamp).toBe(true)
    }
  })

  it('键盘和拖动的取景容差一致，超出边界不会继续偏移', () => {
    expect([.08, -.12, .14, 2, -4].map(frameAngle)).toEqual([0, 0, .14, 1, -1])
  })

  it('回信可以省略，空白回信不通过检查', () => {
    const letter = selectLetter(null)
    expect(() => validateMail([{ ...letter, afterword: undefined }], boxes)).not.toThrow()
    expect(() => validateMail([{ ...letter, afterword: '  ' }], boxes)).toThrow('信件内容缺失')
  })
})
