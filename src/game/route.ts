import { views, type ViewId } from '../content/views'

export const gates = [-.62, .51, .76, -.54, -.7, .55].map((lane, index) => ({
  view: views[Math.floor(index / 2)]!,
  lane,
  at: .18 + .118 * index,
}))

const clamp = (n: number) => Math.min(1, Math.max(-1, n))

export class Route {
  readonly captured = new Set<ViewId>()
  progress = 0
  target = 0
  offset = 0
  boost = 0
  color = 0xffda69

  steer(value: number) {
    this.target = clamp(value)
  }

  aligned(lane: number) {
    return Math.abs(lane - this.offset) <= .32
  }

  advance(seconds: number, keys: number) {
    if (keys) this.steer(this.target + seconds * keys * 1.85)
    this.offset += (this.target - this.offset) * (1 - Math.exp(-7 * seconds))
    this.boost = Math.max(0, this.boost - seconds)
    const before = this.progress
    this.progress = Math.min(1, before + seconds * (1 + this.boost * .54) / 37)
    // 越过光环平面时判定一次，避免低帧率错过碰撞或停在原地反复触发。
    const gate = gates.find(g => before < g.at && this.progress >= g.at)
    if (!gate || !this.aligned(gate.lane)) return
    const fresh = !this.captured.has(gate.view.id)
    this.captured.add(gate.view.id)
    this.color = gate.view.color
    this.boost = 1.52
    return { gate, fresh }
  }
}
