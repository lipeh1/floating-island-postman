import {
  AdditiveBlending, CanvasTexture, Color, DoubleSide, Group, Mesh, MeshBasicMaterial, PlaneGeometry,
  RingGeometry, Sprite, SpriteMaterial,
} from 'three'
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'
import type { Animal } from '../game/archipelago'
import { guestModels, partyModel } from '../content/party'
import { gamePath } from '../paths'

export async function partyAssets() {
  const loader = new GLTFLoader()
  const source = new Group()
  const signal = AbortSignal.timeout(22000)
  const models = await Promise.all([partyModel, ...Object.values(guestModels)].map(async path => {
    const response = await fetch(gamePath(path), { signal })
    if (!response.ok) throw new Error('下载派对模型失败')
    return loader.parseAsync(await response.arrayBuffer(), gamePath('models/'))
  }))
  for (const model of models) source.add(model.scene)
  source.traverse(o => {
    o.castShadow = true
    o.receiveShadow = true
  })
  function copy(name: string) {
    const part = source.getObjectByName(name)
    if (!part) throw new Error('找不到模型部件 ' + name)
    // 外层承载动画，保留 GLB 在网格上的量化变换。
    const group = new Group()
    group.name = name
    group.add(part.clone())
    return group
  }
  return copy
}
export type Copy = Awaited<ReturnType<typeof partyAssets>>

function softDisc() {
  const canvas = document.createElement('canvas')
  canvas.width = canvas.height = 96
  const c = canvas.getContext('2d')!
  const gradient = c.createRadialGradient(48, 48, 0, 48, 48, 48)
  for (const [ratio, color] of [[0, '#fff'], [.32, '#fffe'], [.62, '#fff5'], [1, '#fff0']] as const) {
    gradient.addColorStop(ratio, color)
  }
  c.fillStyle = gradient
  c.fillRect(0, 0, 96, 96)
  return new CanvasTexture(canvas)
}

let disc: CanvasTexture | undefined
export function shadow(w: number, h: number, opacity = .39) {
  const o = new Mesh(new PlaneGeometry(w, h), new MeshBasicMaterial({
    map: disc ??= softDisc(), color: 0x243341, transparent: true, opacity, depthWrite: false,
  }))
  o.rotation.x = -Math.PI / 2
  return o
}

export function glow(color = '#ffd832', scale = 2, opacity = .83) {
  const s = new Sprite(new SpriteMaterial({
    color, map: disc ??= softDisc(), opacity, blending: AdditiveBlending, transparent: true, depthWrite: false,
  }))
  s.scale.setScalar(scale)
  return s
}

export function circle(r: number, color: string, border = .064) {
  const ring = new Mesh(new RingGeometry(r - border, r, 48),
    new MeshBasicMaterial({ color: new Color(color), side: DoubleSide, transparent: true, depthWrite: false }))
  ring.rotation.x = -Math.PI / 2
  return ring
}

export function makeActor(copy: Copy, animal: Animal) {
  const root = new Group()
  const body = new Group()
  const torso = copy(animal)
  const head = animal === 'rilakkuma' ? copy('rilakkumaHead') : undefined
  const bird = animal === 'kiiroitori'
  body.add(torso)
  if (head) body.add(head)
  if (bird) {
    torso.position.y = .818
    torso.rotation.x = -.185
  }
  root.add(body)
  const legs: Group[] = []
  const arms: Group[] = []
  for (const side of ['Left', 'Right']) {
    const d = side === 'Left' ? -1 : 1
    const leg = copy(animal + side + 'Foot')
    if (bird) leg.position.set(d * .312, .141, .304)
    else leg.position.set(d * .197, .181, 0)
    legs.push(leg)
    const arm = copy(animal + side)
    if (bird) arm.position.set(d * .659, .827, .101)
    else arm.position.set(d * .407, .685, 0)
    arms.push(arm)
    root.add(leg, arm)
  }

  function pose(t: number, run: number, wave: boolean, air: boolean, carry: boolean, down = false, nap = 0) {
    const bounce = Math.abs(Math.sin(t * 10.4)) * run * .125
    const breath = Math.sin(t * 2.73)
    body.position.y = bounce + breath * .023
    body.rotation.z = Math.sin(t * 10.4) * run * (bird ? .118 : .075)
    body.rotation.x = air ? -.16 : run * .146
    root.scale.y = root.scale.x * (down ? .51 : 1 + breath * .012 + (air ? .04 : 0))
    // 轻松熊在选角时趴下，头、身体与四肢绕各自的模型原点转动。
    if (head) {
      torso.position.set(.445 * nap, .54 + .133 * nap, -.323 * nap)
      torso.rotation.set(1.31 * nap, -.94 * nap, 0, 'YXZ')
      const tilt = wave ? .105 * Math.sin(t * 4.6) : breath * .024
      head.position.set(-.174 * nap, 1.294 - .346 * nap, .232 * nap)
      head.rotation.set(-.188 - .111 * nap, .015 * nap, tilt * (1 - nap) - .023 * nap, 'YXZ')
    }
    for (let i = 0; i < 2; i++) {
      const k = i * 2 - 1
      const gait = k * Math.cos(t * 10.4) * run
      const leg = legs[i]!, arm = arms[i]!
      leg.rotation.set(air ? k * .74 : gait * .82, 0, 0, 'YXZ')
      leg.position.y = (bird ? .141 : .181) + Math.max(0, gait) * .18
      arm.position.y = (bird ? .827 : .685) + body.position.y
      arm.rotation.x = carry ? -1.22 : -gait * .877
      arm.rotation.z = k * (carry ? 1.92 : air ? 1.04 : wave && i ? 1.96 + .32 * Math.sin(t * 9) : .08 + breath * .063)
      if (bird && !carry) {
        arm.rotation.z = k * (air || wave ? 1.29 + .44 * Math.sin(t * (air ? 19 : 12)) : .045 + breath * .037)
      }
      if (head) {
        const standing = 1 - nap
        leg.position.set(k * .197 * standing + (.743 + k * .122) * nap,
          leg.position.y * standing + .539 * nap, (-.568 + k * .153) * nap)
        leg.rotation.set(leg.rotation.x * standing + 1.349 * nap, -.89 * nap, 0, 'YXZ')
        arm.position.set(k * .407 * standing + (-.168 + k * .263) * nap,
          arm.position.y * standing + .528 * nap, .334 * nap)
        arm.rotation.set(arm.rotation.x * standing - 1.46 * nap, 0, arm.rotation.z * standing - k * .106 * nap, 'YXZ')
      }
    }
  }
  return { root, pose }
}
