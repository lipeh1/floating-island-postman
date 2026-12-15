import { Group, MathUtils, Mesh, type Camera, type Scene } from 'three'
import type { ViewId } from '../content/views'
import type { Phase } from '../game/delivery'
import { screenPoint, type Frame } from './flight'

function separate(model: Group, name: string) {
  const node = model.getObjectByName(name)
  if (!node) throw new Error('模型缺少 ' + name)
  // 保留 GLB 量化时写在节点上的缩放和平移，动作只加在外层。
  const pivot = new Group()
  pivot.add(node)
  return pivot
}

export function travelers(model: Group, scene: Scene, camera: Camera) {
  const gull = separate(model, 'Skipper')
  const whale = separate(model, 'CloudWhale')
  const boat = separate(model, 'Homeward')
  const wings = [-1, 1].map(side => {
    const wing = separate(model, side < 0 ? 'LeftWing' : 'RightWing')
    wing.position.set(side * .235, .47, 0)
    gull.add(wing)
    return { wing, side }
  })
  scene.add(gull, whale, boat)
  boat.traverse(node => {
    if (node instanceof Mesh && node.material.name === 'Glow') {
      node.material = node.material.clone()
      node.material.emissive.setHex(0xffad3d)
    }
  })
  function parent(object: Group, floating: boolean) {
    const host = floating ? camera : scene
    if (host !== object.parent) host.add(object)
  }
  function pose(frame: Frame, aspect: number, t: number, phase: Phase, p: number, elapsed: number,
    view?: ViewId, glider?: Group) {
    const flying = phase === 'flying' && !view
    const onDeck = phase === 'reading' && !view
    const swaying = Math.sin(t * 1.96)
    parent(gull, flying)
    gull.visible = true
    if (flying && glider) {
      gull.scale.setScalar(.11 * Math.min(1, aspect * 1.45) * MathUtils.smoothstep(p, 0, .098) *
        (1 - MathUtils.smoothstep(p, .8, .93)))
      gull.position.copy(glider.position)
      gull.position.x -= Math.min(.52, aspect * .56)
      gull.position.y += .195 + swaying * .052
      gull.rotation.set(.16, Math.PI + .47 + .22 * Math.sin(t), .12 * swaying)
    } else {
      gull.position.set(0, .127, 4.145)
      gull.scale.setScalar(1.067 + .008 * swaying)
      gull.rotation.set(.035 * swaying, (onDeck ? .38 : .075) + Math.sin(.71 * t) * .24, -.044 * swaying)
    }
    for (const { wing, side } of wings) {
      const wave = side === 1 && onDeck ? (.5 + .5 * Math.cos(t * 1.27)) ** 6 : 0
      const flap = flying ? .61 * Math.sin(t * 9.2) : .075 + .06 * swaying + wave * (.91 + .22 * Math.sin(t * 9))
      wing.rotation.set(0, flying ? -.17 * side : (-1.36 + wave * .64) * side, flap * side, 'YZX')
    }

    whale.visible = view === 'whale' || (flying && p > .07 && p < .44)
    parent(whale, flying)
    if (whale.visible) {
      if (flying) {
        const k = (p - .07) / .37
        whale.position.copy(screenPoint(frame, aspect, 1.27 - 1.57 * k, .297 + .027 * Math.cos(k * Math.PI * 2), 8))
        whale.scale.setScalar(.273 * Math.min(1, aspect))
      } else {
        whale.position.set(-3.94, 1.07 + swaying * .126, 4.19)
        whale.scale.setScalar(.97)
      }
      whale.rotation.set(-.1, (flying ? .1 : .42) + .084 * Math.sin(t), -.036 + .078 * Math.sin(.81 * t))
    }

    boat.visible = view === 'sail' || (flying && p > .29 && p < .692) ||
      (!view && phase === 'delivered' && elapsed > 1.21)
    parent(boat, flying)
    if (boat.visible) {
      if (flying) {
        const k = (p - .29) / .402
        boat.position.copy(screenPoint(frame, aspect, 1.18 - 1.47 * k, .401 + .031 * Math.cos(k * 6), 8))
        boat.scale.setScalar(.296 * Math.min(1, aspect))
      } else if (view) {
        boat.position.set(-3.21, -.69 + .094 * swaying, 4.39)
        boat.scale.setScalar(1.56)
      } else {
        const k = MathUtils.smootherstep(elapsed, 1.21, 5.15)
        boat.position.set(11.4 - 7.59 * k, -.73 + .37 * k + .105 * swaying, 4.32)
        boat.scale.setScalar(.777)
      }
      boat.rotation.set(.016, .26 + Math.sin(t * .344) * .139, -.044 + .055 * swaying)
    }
  }
  return { pose }
}
