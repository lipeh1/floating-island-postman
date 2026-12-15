import {
  AdditiveBlending, Box3, CanvasTexture, Color, DirectionalLight, DoubleSide, Group,
  HemisphereLight, MathUtils, Mesh, MeshBasicMaterial, MeshStandardMaterial, PlaneGeometry,
  PointLight, Raycaster, Scene, Sprite, SpriteMaterial, Vector2, Vector3,
  type Camera,
} from 'three'
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'
import { boxes, modelPath } from '../content/mail'
import { gamePath } from '../paths'
import type { ViewId } from '../content/views'

export async function loadModel() {
  const response = await fetch(gamePath(modelPath), { signal: AbortSignal.timeout(20000) })
  if (!response.ok) throw new Error('浮岛模型下载失败')
  const data = await response.arrayBuffer()
  const gltf = await new GLTFLoader().parseAsync(data, gamePath('models/'))
  return gltf.scene
}

function texture(width: number, height: number, draw: (c: CanvasRenderingContext2D) => void) {
  const canvas = document.createElement('canvas')
  canvas.width = width
  canvas.height = height
  draw(canvas.getContext('2d')!)
  return new CanvasTexture(canvas)
}

function lightTexture() {
  return texture(128, 128, c => {
    const g = c.createRadialGradient(64, 64, 0, 64, 64, 64)
    for (const [x, alpha] of [[0, 1], [.12, .83], [.29, .36], [.51, .15], [1, 0]] as const) {
      g.addColorStop(x, 'rgba(255,255,255,' + alpha + ')')
    }
    c.fillStyle = g
    c.fillRect(0, 0, 128, 128)
  })
}

function lightBeam(side: number) {
  const map = texture(512, 128, c => {
    const g = c.createLinearGradient(0, 0, 512, 0)
    g.addColorStop(0, '#fff')
    g.addColorStop(.34, '#ffffff70')
    g.addColorStop(1, '#ffffff00')
    c.fillStyle = g
    c.beginPath()
    c.moveTo(0, 57)
    c.lineTo(512, 2)
    c.lineTo(512, 126)
    c.lineTo(0, 71)
    c.fill()
  })
  const mat = new MeshBasicMaterial({
    map, color: 0xffb44c, transparent: true, depthWrite: false,
    side: DoubleSide, blending: AdditiveBlending,
  })
  const beam = new Mesh(new PlaneGeometry(13, 3.8).translate(6.5, 0, 0), mat)
  beam.scale.x = side
  beam.rotation.z = side * .067
  return beam
}

const windows = [
  { name: 'Beacon', delay: .55, spots: [[1.05, 5.4, -.47, 4.5]] },
  { name: 'Window1', delay: 1.65, spots: [[1.05, 3.08, -.11, 1.58], [1.2, 3.94, -.23, 1.04]] },
  { name: 'Window2', delay: 2.25, spots: [[1.05, 1.47, .14, .91]] },
  { name: 'Window3', delay: 2.85, spots: [[-1.36, .85, .49, 1.85], [-.5, .84, -.2, 1.18]] },
  { name: 'Window4', delay: 3.35, spots: [[-1.83, 1.86, .42, 1.3], [3.34, 1.35, .51, 1.04]] },
  { name: 'Window5', delay: 3.95, spots: [[3.65, .64, .4, 1.67], [2.42, .67, .33, 1.14]] },
] as const

export function buildIsland(scene: Scene, model: Group) {
  function requireNode(name: string) {
    const obj = model.getObjectByName(name)
    if (!obj) throw new Error('模型中缺少 ' + name)
    return obj
  }

  const plane = requireNode('Glider')
  plane.removeFromParent()
  const targets = boxes.map(box => {
    const obj = requireNode(box.node)
    // 邮箱与屋顶共用纸色，悬停时只高亮这一只邮箱。
    obj.traverse(node => {
      if (node instanceof Mesh) node.material = node.material.clone()
    })
    return { id: box.id, bounds: new Box3().setFromObject(obj).expandByScalar(.065), obj }
  })
  const materials = new Map<string, MeshStandardMaterial>()
  model.traverse(child => {
    if (!(child instanceof Mesh)) return
    child.castShadow = child.receiveShadow = true
    materials.set(child.material.name, child.material)
  })
  scene.add(model)
  const sky = new HemisphereLight(0xa9d4ff, 0x9e81d7, 1.36)
  const key = new DirectionalLight(0xffe8d4, 1.94)
  key.position.set(-5, 10, 5)
  key.castShadow = true
  Object.assign(key.shadow.camera, { left: -6, right: 6, top: 8, bottom: -6, near: .5, far: 25 })
  key.shadow.camera.updateProjectionMatrix()
  key.shadow.mapSize.set(2048, 2048)
  key.shadow.normalBias = .016
  key.shadow.bias = -.00022
  key.shadow.radius = 3
  const rim = new DirectionalLight(0x74e5ff, 2.79)
  rim.position.set(4, 3, -6)
  scene.add(sky, key, rim)

  const map = lightTexture()
  materials.get('Glow')?.emissive.setHex(0xff9934)
  materials.get('Starlight')?.emissive.setHex(0xd57919)
  for (const [x,y,z] of [[-3.84,-1.98,2.725],[-2.102,-2.447,3.616],[2.311,-2.83,3.655],[4.912,-2.354,1.287]] as const) {
    const glow = new Sprite(new SpriteMaterial({
      map, color: 0xff9830, blending: AdditiveBlending, depthWrite: false, transparent: true, opacity: .77,
    }))
    glow.position.set(x, y, z+.05)
    glow.scale.setScalar(1.25)
    model.add(glow)
  }
  const shade = new MeshBasicMaterial({ map, color: 0x151335, transparent: true, opacity: .72, depthWrite: false })
  for (const [x, z, r] of [[-1.3, 2.467, 1.89], [1.25, 2.467, 1.89], [-1.66, -.65, 4.65], [3.06, -.21, 3.42], [1.05, -1.04, 5.11], [-3.58, -.14, 2.6]] as const) {
    const patch = new Mesh(new PlaneGeometry(r, r), shade)
    patch.position.set(x, .06, z)
    patch.rotation.x = -Math.PI / 2
    model.add(patch)
  }
  const lights = windows.map(({ name, delay, spots }) => {
    const material = materials.get(name)
    if (!material) throw new Error('缺少灯光材质 ' + name)
    const base = material.color.clone()
    const bright = new Color(name === 'Beacon' ? 0xffda58 : 0xff982b)
    const sprites = spots.map(([x, y, z, size]) => {
      const sprite = new Sprite(new SpriteMaterial({
        map, color: 0xff8a19, blending: AdditiveBlending,
        depthWrite: false, transparent: true,
      }))
      sprite.position.set(x, y, z)
      sprite.scale.setScalar(size)
      sprite.renderOrder = 3
      scene.add(sprite)
      return sprite
    })
    return (time: number) => {
      const k = MathUtils.smoothstep(time, delay, delay + .68)
      material.color.copy(base).lerp(bright, k)
      material.emissive.copy(bright).multiplyScalar(k * 2.75)
      for (const s of sprites) {
        s.visible = k > 0
        s.material.opacity = k * 1.19
      }
    }
  })
  const lantern = new PointLight(0xffad36, 0, 4.9)
  lantern.position.set(1.05, 5.5, -.34)
  const porch = new PointLight(0xff8c36, 0, 5.5)
  porch.position.set(0, 1.21, 1.4)
  const rays = new Group()
  const beams = [lightBeam(-1), lightBeam(1)]
  rays.add(...beams)
  rays.position.set(1.05, 5.43, -1.04)
  scene.add(rays, lantern, porch)

  const raycaster = new Raycaster()
  const hit = new Vector3()
  return {
    plane,
    slot(id: string, camera: Camera) {
      const box = targets.find(target => target.id === id)!.bounds
      const point = box.getCenter(new Vector3())
      point.y = box.min.y + (box.max.y - box.min.y) * .62
      point.z = box.max.z
      return point.project(camera)
    },
    pick(point: Vector2, camera: Camera) {
      raycaster.setFromCamera(point, camera)
      return targets.find(t => raycaster.ray.intersectBox(t.bounds, hit))?.id
    },
    highlight(id?: string) {
      for (const target of targets) target.obj.traverse(node => {
        if (node instanceof Mesh) node.material.emissive.setHex(target.id === id ? 0x58331a : 0)
      })
    },
    illuminate(time: number, drift: number, view?: ViewId) {
      rim.color.setHex(view === 'sail' ? 0xff9c58 : view === 'whale' ? 0x70fce5 : view === 'stars' ? 0xce8cff : 0x74e5ff)
      key.color.setHex(view === 'sail' ? 0xffd39c : view === 'whale' ? 0xd8fdff : 0xffe8d4)
      for (const update of lights) update(time)
      const k = MathUtils.smoothstep(time, .51, 1.68)
      lantern.intensity = 8.5 * k
      porch.intensity = 3.8 * MathUtils.smoothstep(time, 2.65, 4.56)
      rays.visible = k > 0
      rays.rotation.y = .285 + Math.sin(drift * .54) * .41
      for (const beam of beams) beam.material.opacity = k * .71
      return time >= windows[windows.length - 1]!.delay + .68
    },
  }
}
