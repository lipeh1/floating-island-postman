import {
  AdditiveBlending, CanvasTexture, Color, DoubleSide, Group, Mesh, MeshBasicMaterial, PlaneGeometry,
  RingGeometry, Sprite, SpriteMaterial,
} from 'three'
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'
import type { Animal } from '../game/archipelago'
import { partyModel } from '../content/party'
import { gamePath } from '../paths'

export async function partyAssets() {
  const response = await fetch(gamePath(partyModel), { signal: AbortSignal.timeout(22000) })
  if (!response.ok) throw new Error('下载浮岛失败')
  const gltf = await new GLTFLoader().parseAsync(await response.arrayBuffer(), gamePath('models/'))
  const source = gltf.scene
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
  const body = copy(animal)
  root.add(body)
  const legs: Group[] = []
  const arms: Group[] = []
  for (const side of ['Left', 'Right']) {
    const d = side === 'Left' ? -1 : 1
    const leg = copy(animal + side + 'Foot')
    leg.position.set(d * .197, .181, 0)
    legs.push(leg)
    const arm = copy(animal + side)
    arm.position.set(d * .407, .685, 0)
    arms.push(arm)
    root.add(leg, arm)
  }

  function pose(t: number, run: number, wave: boolean, air: boolean, carry: boolean, down = false) {
    const bounce = Math.abs(Math.sin(t * 10.4)) * run * .125
    const breath = Math.sin(t * 2.73)
    body.position.y = bounce + breath * .023
    body.rotation.z = Math.sin(t * 10.4) * run * .075
    body.rotation.x = air ? -.16 : run * .146
    root.scale.y = down ? .51 : 1 + breath * .012 + (air ? .04 : 0)
    for (let i = 0; i < 2; i++) {
      const k = i * 2 - 1
      const gait = k * Math.cos(t * 10.4) * run
      const leg = legs[i]!, arm = arms[i]!
      leg.rotation.x = air ? k * .74 : gait * .82
      leg.position.y = .181 + Math.max(0, gait) * .18
      arm.position.y = .685 + body.position.y
      arm.rotation.x = carry ? -1.22 : -gait * .877
      arm.rotation.z = k * (carry ? 1.92 : air ? 1.04 : wave && i ? 1.96 + .32 * Math.sin(t * 9) : .08 + breath * .063)
    }
  }
  return { root, pose }
}
