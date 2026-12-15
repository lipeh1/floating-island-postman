import { describe, expect, it } from 'vitest'
import { boxes, letters, selectLetter, validateMail } from '../src/content/mail'
import { Delivery } from '../src/game/delivery'

const letter = selectLetter(null)

describe('灯塔投递', () => {
  it('启程和抵达前均不能投递', () => {
    const trip = new Delivery(letter, boxes)
    trip.arrive()
    expect(trip.deliver('star').type).toBe('ignored')
    trip.depart()
    expect(trip.deliver('star').type).toBe('ignored')
    expect(trip.stamp).toBeNull()
  })

  it('错投保留信件与进度，线索指向目标', () => {
    const trip = new Delivery(letter, boxes)
    trip.depart()
    trip.arrive()
    expect(trip.deliver('tide')).toMatchObject({ type: 'retry', hint: expect.stringContaining('五角星') })
    expect(trip.phase).toBe('choosing')
    expect(trip.letter).toBe(letter)
    expect(trip.stamp).toBeNull()
    expect(trip.deliver('star')).toEqual({ type: 'awarded', stamp: letter.stamp })
  })

  it('同一帧多输入、重复到达和重玩均不重复发奖', () => {
    const trip = new Delivery(letter, boxes)
    trip.depart()
    trip.arrive()
    const results = Array.from({ length: 100 }, () => trip.deliver('star').type)
    expect(results.filter(type => type === 'awarded')).toHaveLength(1)
    expect(results.slice(1).every(type => type === 'ignored')).toBe(true)
    trip.arrive()
    trip.depart()
    expect(trip.deliver('tide').type).toBe('ignored')
    expect(trip.phase).toBe('delivered')
    trip.reread()
    trip.depart()
    trip.arrive()
    expect(trip.deliver('star').type).toBe('replay')
    expect(trip.stamp).toEqual(letter.stamp)
  })

  it('换信即可改变正确邮箱', () => {
    const trip = new Delivery({ ...letter, mailboxId: 'tide' }, boxes)
    trip.depart()
    trip.arrive()
    expect(trip.deliver('star')).toMatchObject({ type: 'retry', hint: expect.stringContaining('海浪') })
    expect(trip.deliver('tide').type).toBe('awarded')
  })
})

describe('内容关联', () => {
  it('加载所有信件', () => {
    for (const entry of letters) expect(selectLetter(entry.id)).toBe(entry)
    expect(() => selectLetter('missing')).toThrow('找不到这封信')
  })
  it('拒绝重复的邮箱、信件和邮戳 ID', () => {
    expect(() => validateMail(letters, boxes.concat(boxes))).toThrow('邮箱 ID')
    expect(() => validateMail([letter, letter], boxes)).toThrow('信件 ID')
    expect(() => validateMail([letter, { ...letter, id: 'other' }], boxes)).toThrow('邮戳 ID')
  })
  it('按原始类型检查投稿 ID，缺失值不能和字符串共用存档', () => {
    const incomplete = { ...letter, stamp: { name: '星星', image: '/stamps/star.svg' } }
    const other = { ...letter, id: 'other', stamp: { ...letter.stamp, id: 'undefined' } }
    expect(() => validateMail([incomplete, other], boxes)).toThrow(/邮戳 ID.*stamp\.id/)
    for (const id of [null, undefined, true, false, 1, [], ['star'], {}, '', ' ', '星']) {
      expect(() => validateMail([{ ...letter, id }], boxes)).toThrow('信件 ID')
      expect(() => validateMail([{ ...letter, mailboxId: id }], boxes)).toThrow('邮箱 ID')
      expect(() => validateMail([{ ...letter, stamp: { ...letter.stamp, id } }], boxes)).toThrow('邮戳 ID')
    }
    for (const malformed of [null, [], true, { ...letter, stamp: null }, { ...letter, stamp: [] }]) {
      expect(() => validateMail([malformed], boxes)).toThrow(/信件结构|邮戳结构/)
    }
    expect(() => validateMail([{ ...letter, stamp: { ...letter.stamp, image: ['/stamps/star.svg'] } }], boxes))
      .toThrow('资源路径')
  })
  it('拒绝找不到的邮箱和无效图片地址', () => {
    expect(() => validateMail([{ ...letter, mailboxId: 'void' }], boxes)).toThrow('找不到目标邮箱')
    for (const image of ['', 'https://example.org/image.svg', '/stamps/../image.svg']) {
      expect(() => validateMail([{ ...letter, stamp: { ...letter.stamp, image } }], boxes)).toThrow('资源路径')
    }
  })
})
