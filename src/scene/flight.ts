import {
  AdditiveBlending, BufferGeometry, Color, Float32BufferAttribute, Group,
  LineBasicMaterial, LineSegments, MathUtils, Mesh, MeshBasicMaterial,
  Shape, ShapeGeometry, Vector3, TorusGeometry, DoubleSide, InstancedMesh, Object3D,
} from 'three'
import { gates, Route } from '../game/route'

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
const fovScale = 2 * Math.tan(Math.PI * 16 / 180)

// 纸飞机坐标使用镜头空间，横向范围随屏幕宽度变化。
export function screenPoint(frame: Frame, aspect: number, u: number, v: number, distance: number) {
  const height = distance * fovScale
  return new Vector3((u - frame.u) * height * aspect, (frame.v - v) * height, -distance)
}

function ring(color: number, star: ShapeGeometry) {
  const group = new Group()
  const gilding = new MeshBasicMaterial({ color: 0xffedb8, transparent: true, side: DoubleSide, depthWrite: false })
  const halo = new MeshBasicMaterial({
    color, transparent: true, depthWrite: false, blending: AdditiveBlending, side: DoubleSide,
  })
  group.add(new Mesh(new TorusGeometry(1, .105, 6, 52), halo))
  group.add(new Mesh(new TorusGeometry(.99, .026, 6, 52), gilding))
  group.add(new Mesh(new TorusGeometry(1.17, .008, 5, 52), gilding))
  for (let i = 0; i < 8; i++) {
    const spark = new Mesh(star, gilding)
    const a = i * Math.PI / 4
    spark.position.set(1.17 * Math.sin(a), 1.17 * Math.cos(a), .05)
    spark.scale.setScalar(i === 0 ? .24 : i % 2 ? .048 : .107)
    group.add(spark)
  }
  const jewel = new Mesh(star, halo)
  jewel.scale.setScalar(.32)
  group.add(jewel)
  return { group, gilding, halo, jewel }
}

export class Flight {
  readonly group = new Group()
  readonly glider = new Group()
  private readonly sparkle = paperStar()
  private readonly wind = slipstream()
  private readonly mote = new Object3D()
  private readonly burst = new InstancedMesh(this.sparkle, new MeshBasicMaterial({
    transparent: true, depthWrite: false, blending: AdditiveBlending, side: DoubleSide,
  }), 46)
  private readonly portals = gates.map(gate => {
    const portal = ring(gate.view.color, this.sparkle)
    this.group.add(portal.group)
    const trail = Array.from({ length: 7 }, (_, j) => {
      const star = new Mesh(this.sparkle, new MeshBasicMaterial({ color: 0xffe39a, transparent: true, depthWrite: false }))
      this.group.add(star)
      return { star, at: gate.at - .011 * (j + 1) }
    })
    return { gate, portal, trail }
  })
  route = new Route()
  private readonly gold = new Color(0xffc344)
  private readonly cream = new Color(0xfffee2)

  constructor(plane: Object3D) {
    this.glider.add(plane)
    this.burst.frustumCulled = false
    this.group.add(this.glider, this.wind, this.burst)
  }

  pose(frame: Frame, aspect: number, tall: boolean, t: number, flying: boolean) {
    const { offset, target, boost, progress } = this.route
    const p = flying ? progress : 0
    const enter = MathUtils.smootherstep(p, 0, .112)
    const exit = MathUtils.smootherstep(p, .836, .978)
    const range = Math.min(.31, .44 / aspect)
    const u = MathUtils.lerp(tall ? .171 : .486, .5 + offset * range * (1 - exit), enter)
    const v = MathUtils.lerp(tall ? .118 : .295, .636 - exit * .18, enter) + .007 * Math.sin(t * 1.6)
    const plane = this.glider
    plane.position.copy(screenPoint(frame, aspect, u, v, 4.6))
    const tilt = target - offset
    plane.rotation.set(.46 + Math.sin(t * 1.2) * .034, -.99 * (1 - enter) - tilt * .16,
      -.17 + .17 * enter - tilt * .48 - enter * .055 * Math.sin(t * 1.36), 'YXZ')
    const scale = Math.min(aspect * 1.35, 1) * MathUtils.lerp(.158, .39, enter) * (1 - exit)
    plane.scale.setScalar(scale)
    plane.visible = scale > .001
    this.wind.visible = flying
    this.burst.visible = flying && boost > 0
    if (this.burst.visible) {
      const life = boost / 1.52
      this.burst.material.color.setHex(this.route.color)
      this.burst.material.opacity = Math.min(1, life * 3)
      for (let i = 0; i < this.burst.count; i++) {
        const a = i * 2.399
        const r = (1 - life ** 2) * (1 + Math.sin(i * 1267) * .66) + .11
        this.mote.position.copy(plane.position)
        this.mote.position.x += Math.cos(a) * r
        this.mote.position.y += Math.sin(a) * r * .79
        this.mote.position.z += .78 * (1 - life)
        this.mote.rotation.z = a + 5 * life
        this.mote.scale.setScalar((.018 + i % 4 * .012) * life)
        this.mote.updateMatrix()
        this.burst.setMatrixAt(i, this.mote.matrix)
      }
      this.burst.instanceMatrix.needsUpdate = true
    }
    if (!flying) {
      for (const { portal, trail } of this.portals) {
        portal.group.visible = false
        for (const { star } of trail) star.visible = false
      }
      return
    }
    // 细长的风线从消失点掠过，顺风时变长、变亮。
    const points = this.wind.geometry.getAttribute('position')
    this.wind.material.opacity = (.18 + boost * .37) * enter * (1 - exit)
    for (let i = 0; i < points.count; i += 2) {
      const angle = i * 2.399
      const fraction = (p * (9 + i % 7) + i * .137) % 1
      const d = .17 + .63 * fraction ** 2
      for (const end of [0, 1]) {
        const radius = d + end * (.02 + boost * .11) * fraction
        const x = frame.u + Math.cos(angle) * radius
        const y = frame.v + Math.sin(angle) * radius
        const pos = screenPoint(frame, aspect, x, y, 5.3)
        points.setXYZ(i + end, pos.x, pos.y, pos.z)
      }
    }
    points.needsUpdate = true
    for (const { gate, portal, trail } of this.portals) {
      const d = (gate.at - p) / .153
      const near = 1 - d
      const u = .5 + gate.lane * range
      const aligned = this.route.aligned(gate.lane)
      portal.group.visible = d > -.19 && d < 1
      if (portal.group.visible) {
        const a = MathUtils.smoothstep(near, 0, .44) * MathUtils.smoothstep(d, -.19, 0)
        portal.gilding.opacity = a
        portal.halo.opacity = a * (aligned ? .91 : .48)
        const lane = MathUtils.lerp(frame.u, u, Math.min(1, near * 1.35))
        portal.group.position.copy(screenPoint(frame, aspect, lane, MathUtils.lerp(.38, .61, near ** 2), 5.6))
        portal.group.scale.setScalar((.08 + .415 * near ** 2) * Math.min(1, aspect * 1.28))
        portal.group.rotation.z = Math.sin(t * 2) * .09
        portal.jewel.rotation.z = t * .86
      }
      for (const { star, at } of trail) {
        const k = 1 - (at - p) / .14
        star.visible = k > .1 && k < 1.11
        if (!star.visible) continue
        const hit = k > .92 && aligned
        const x = MathUtils.lerp(frame.u, u, Math.min(1, k * 1.35))
        star.position.copy(screenPoint(frame, aspect, x, MathUtils.lerp(.38, .63, k ** 2), hit ? 3.8 : 5))
        star.scale.setScalar((.008 + k ** 2 * .033) * (hit ? 1.34 : 1))
        star.rotation.z = .3 * Math.sin(t * 3 + at * 100)
        star.material.color.copy(hit ? this.cream : this.gold)
        star.material.opacity = MathUtils.smoothstep(k, .3, .67) * (1 - MathUtils.smoothstep(k, .94, 1.11))
      }
    }
  }
}
