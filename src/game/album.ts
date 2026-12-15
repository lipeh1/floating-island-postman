import { views, type ViewId } from '../content/views'

export type Shelf = Pick<Storage, 'getItem' | 'setItem'>

export class Album {
  private readonly cards = new Map<ViewId, number>()
  readonly key: string
  private stamped = false

  constructor(stampId: string, private readonly shelf?: Shelf) {
    this.key = 'postman:1:' + stampId
    this.refresh()
  }

  private read(key: string) {
    try {
      return JSON.parse(this.shelf?.getItem(key) ?? 'null')
    } catch { /* 隐私模式和损坏的存档都不妨碍本次试玩。 */ }
  }

  private write(key: string, value: unknown) {
    try {
      this.shelf?.setItem(key, JSON.stringify(value))
    } catch { /* 存储空间不足时只在内存中保留。 */ }
  }

  refresh() {
    // 旧版把整本手册存为一条。现在每张卡独立写入，永远不会覆盖别页的邮戳或另一张卡。
    const legacy = this.read(this.key)
    this.stamped ||= legacy?.stamped === true
    for (const { id } of views) {
      const stored = this.read(this.key + ':' + id)
      const angle = Number.isFinite(stored) && Math.abs(stored) <= 1 ? stored : legacy?.cards?.[id]
      if (Number.isFinite(angle) && Math.abs(angle) <= 1) this.cards.set(id, angle)
    }
  }

  get hasStamp() { return this.stamped }
  get complete() { return this.cards.size === views.length }
  get count() { return this.cards.size }
  has(id: ViewId) { return this.cards.has(id) }
  angle(id: ViewId) { return this.cards.get(id) ?? 0 }

  registerStamp() {
    this.refresh()
    if (this.stamped) return false
    this.stamped = true
    this.write(this.key, { stamped: true, cards: Object.fromEntries(this.cards) })
    return true
  }

  collect(id: ViewId, angle = 0) {
    this.refresh()
    if (this.cards.has(id) || !Number.isFinite(angle) || Math.abs(angle) > 1) return false
    this.cards.set(id, angle)
    this.write(this.key + ':' + id, angle)
    return true
  }

  remember(id: ViewId, angle: number) {
    if (!this.cards.has(id) || !Number.isFinite(angle) || Math.abs(angle) > 1) return
    this.cards.set(id, angle)
    this.write(this.key + ':' + id, angle)
  }
}

// 取景只要求对齐，不限时。按钮和拖动共用相同的容差。
export function frameAngle(value: number) {
  return Math.abs(value) <= .12 ? 0 : Math.max(-1, Math.min(1, value))
}
