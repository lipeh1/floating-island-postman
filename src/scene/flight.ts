import {
  AdditiveBlending, BufferGeometry, Color, Float32BufferAttribute, Group,
  LineBasicMaterial, LineSegments, MathUtils, Mesh, MeshBasicMaterial,
  Shape, ShapeGeometry, Vector3,
  type Object3D,
} from 'three'

export interface Frame {
  size: number
  y: number
  z: number
  azimuth: number
  elevation: number
  u: number
  v: number
}

export function mix(a: Frame, b: Frame, t: number): Frame {
  return {
    size: MathUtils.lerp(a.size, b.size, t),
    y: MathUtils.lerp(a.y, b.y, t),
    z: MathUtils.lerp(a.z, b.z, t),
    azimuth: MathUtils.lerp(a.azimuth, b.azimuth, t),
    elevation: MathUtils.lerp(a.elevation, b.elevation, t),
    u: MathUtils.lerp(a.u, b.u, t),
    v: MathUtils.lerp(a.v, b.v, t),
  }
}

export function islandView(aspect: number, tall: boolean, done: boolean): Frame {
  const width = tall ? .94 : .568
  const height = tall ? (done ? .66 : .488) : .927
  return {
    size: Math.max(12.6 / height, 10.87 / (width * aspect)),
    y: 1.49, z: 0, azimuth: done ? .34 : .29, elevation: .292,
    u: tall ? .5 : .682, v: tall ? (done ? .36 : .247) : .496,
  }
}

export function postView(aspect: number): Frame {
  return {
    size: Math.max(5.55, 5.04 / aspect), y: .98, z: 1.78,
    azimuth: 0, elevation: .24, u: .5, v: .46,
  }
}

export function flyingView(aspect: number, tall: boolean, p: number) {
  const track = {
    size: MathUtils.lerp(64, 13, p ** 1.4) * Math.max(1, .81 / aspect),
    y: 1.3, z: 0, azimuth: .56 * Math.sin(p * 6.28) - .06,
    elevation: .21 + Math.cos(p * 7) * .098,
    u: .5 + Math.sin(p * 7.5) * .135, v: .34 + .099 * p,
  }
  const depart = mix(islandView(aspect, tall, false), track, MathUtils.smootherstep(p, 0, .165))
  return mix(depart, postView(aspect), MathUtils.smootherstep(p, .83, 1))
}

function paperStar() {
  const shape = new Shape()
  shape.moveTo(0, 1)
  for (let i = 1; i < 10; i++) {
    const r = i % 2 ? .47 : 1
    shape.lineTo(r * Math.sin(i * Math.PI / 5), r * Math.cos(i * Math.PI / 5))
  }
  shape.closePath()
  return new ShapeGeometry(shape)
}

function slipstream() {
  const geo = new BufferGeometry()
  geo.setAttribute('position', new Float32BufferAttribute(new Float32Array(36 * 6), 3))
  const lines = new LineSegments(geo, new LineBasicMaterial({
    color: 0xffe4ba, transparent: true, depthWrite: false, blending: AdditiveBlending,
  }))
  lines.frustumCulled = false
  return lines
}
const turns = [-.61, .53, -.37, .69, -.59, .27]
const fovScale = 2 * Math.tan(Math.PI * 16 / 180)

// 纸飞机坐标使用镜头空间，横向范围随屏幕宽度变化。
function screenPoint(frame: Frame, aspect: number, u: number, v: number, distance: number) {
  const height = distance * fovScale
  return new Vector3((u - frame.u) * height * aspect, (frame.v - v) * height, -distance)
}

export class Flight {
  readonly group = new Group()
  readonly glider = new Group()
  private readonly sparkle = paperStar()
  private readonly wind = slipstream()
  private readonly sparks = turns.flatMap((lane, i) => {
    return Array.from({ length: 5 }, (_, j) => {
      const star = new Mesh(this.sparkle, new MeshBasicMaterial({ color: 0xffe39a, transparent: true }))
      this.group.add(star)
      return { star, lane, at: .207 + .11 * i + .014 * j }
    })
  })
  private offset = 0
  private target = 0
  private boost = 0
  private progress = 0
  private readonly gold = new Color(0xffc344)
  private readonly cream = new Color(0xfffee2)

  constructor(plane: Object3D) {
    this.glider.add(plane)
    this.group.add(this.glider, this.wind)
  }

  reset() {
    this.progress = this.target = this.offset = this.boost = 0
  }

  steer(direction: number) {
    this.target = MathUtils.clamp(direction, -1, 1)
  }

  advance(dt: number, keys: number) {
    if (keys) this.steer(this.target + dt * keys * 1.85)
    this.offset = MathUtils.damp(this.offset, this.target, 7, dt)
    this.boost = Math.max(0, this.boost - dt)
    const before = this.progress
    this.progress += dt * (1 + this.boost * .62) / 34
    for (const { at, lane } of this.sparks) {
      if (before < at && this.progress >= at && Math.abs(lane - this.offset) < .21) {
        this.boost = 1.2
      }
    }
    return Math.min(this.progress, 1)
  }

  pose(frame: Frame, aspect: number, tall: boolean, t: number, flying: boolean) {
    const p = flying ? this.progress : 0
    const enter = MathUtils.smootherstep(p, 0, .112)
    const exit = MathUtils.smootherstep(p, .836, .978)
    const range = Math.min(.31, .44 / aspect)
    const u = MathUtils.lerp(tall ? .171 : .48, .5 + this.offset * range * (1 - exit), enter)
    const v = MathUtils.lerp(tall ? .118 : .295, .636 - exit * .18, enter) + .007 * Math.sin(t * 1.6)
    const plane = this.glider
    plane.position.copy(screenPoint(frame, aspect, u, v, 4.6))
    const tilt = this.target - this.offset
    plane.rotation.set(.46 + Math.sin(t * 1.2) * .034, -.99 * (1 - enter) - tilt * .16,
      -.17 + .17 * enter - tilt * .48 - enter * .055 * Math.sin(t * 1.36), 'YXZ')
    const scale = Math.min(aspect * 1.35, 1) * MathUtils.lerp(.158, .39, enter) * (1 - exit)
    plane.scale.setScalar(scale)
    plane.visible = scale > .001
    this.wind.visible = flying
    if (!flying) {
      for (const { star } of this.sparks) star.visible = false
      return
    }
    // 细长的风线从消失点掠过，顺风时变长、变亮。
    const points = this.wind.geometry.getAttribute('position')
    this.wind.material.opacity = (.18 + this.boost * .37) * enter * (1 - exit)
    for (let i = 0; i < points.count; i += 2) {
      const angle = i * 2.399
      const fraction = (p * (9 + i % 7) + i * .137) % 1
      const d = .17 + .63 * fraction ** 2
      for (const end of [0, 1]) {
        const radius = d + end * (.02 + this.boost * .11) * fraction
        const x = frame.u + Math.cos(angle) * radius
        const y = frame.v + Math.sin(angle) * radius
        const pos = screenPoint(frame, aspect, x, y, 5.3)
        points.setXYZ(i + end, pos.x, pos.y, pos.z)
      }
    }
    points.needsUpdate = true
    for (const { star, lane, at } of this.sparks) {
      const d = (at - p) / .158
      star.visible = d > -.165 && d < 1
      if (!star.visible) continue
      const near = 1 - d
      const hit = d < .07 && Math.abs(lane - this.offset) < .21
      const px = MathUtils.lerp(frame.u, .5 + lane * range, near)
      star.position.copy(screenPoint(frame, aspect, px, MathUtils.lerp(frame.v, .593, near ** 2), hit ? 3.8 : 5))
      const s = (.009 + near ** 2 * .047) * (hit ? 1.35 : 1)
      star.scale.setScalar(s)
      star.rotation.z = .22 * Math.sin(t * 3 + at * 100)
      star.material.color.copy(hit ? this.cream : this.gold)
      star.material.opacity = MathUtils.smoothstep(near, 0, .3) * MathUtils.smoothstep(d, -.165, 0)
    }
  }
}
