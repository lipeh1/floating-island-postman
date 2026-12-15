import { views, type ViewId } from '../content/views'

export type Shelf = Pick<Storage, 'getItem' | 'setItem'>

export class Album {
  private readonly cards = new Map<ViewId, number>()
  private readonly key: string
  private stamped = false

  constructor(stampId: string, private readonly shelf?: Shelf) {
    this.key = 'postman:1:' + stampId
    try {
      const data = JSON.parse(shelf?.getItem(this.key) ?? '{}')
      this.stamped = data?.stamped === true
      for (const view of views) {
        const angle = data?.cards?.[view.id]
        if (Number.isFinite(angle) && Math.abs(angle) <= 1) this.cards.set(view.id, angle)
      }
    } catch { /* 隐私模式和损坏的存档都不妨碍本次试玩。 */ }
  }

  get hasStamp() { return this.stamped }
  get complete() { return this.cards.size === views.length }
  get count() { return this.cards.size }
  has(id: ViewId) { return this.cards.has(id) }
  angle(id: ViewId) { return this.cards.get(id) ?? 0 }

  registerStamp() {
    this.stamped = true
    this.save()
  }

  collect(id: ViewId, angle = 0) {
    if (this.cards.has(id)) return false
    this.cards.set(id, angle)
    this.save()
    return true
  }

  remember(id: ViewId, angle: number) {
    if (!this.cards.has(id) || !Number.isFinite(angle) || Math.abs(angle) > 1) return
    this.cards.set(id, angle)
    this.save()
  }

  private save() {
    try {
      this.shelf?.setItem(this.key, JSON.stringify({ stamped: this.stamped, cards: Object.fromEntries(this.cards) }))
    } catch { /* 存储空间不足时只在内存中保留。 */ }
  }
}

// 取景只要求对齐，不限时。按钮和拖动共用相同的容差。
export function frameAngle(value: number) {
  return Math.abs(value) <= .12 ? 0 : Math.max(-1, Math.min(1, value))
}
