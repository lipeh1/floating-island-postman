import { localPoint, viewport } from '../viewport'
import {
  Color, DirectionalLight, Fog, Group, HemisphereLight, MathUtils, OrthographicCamera, PCFShadowMap, Raycaster,
  Scene, Vector2, Vector3, WebGLRenderer,
} from 'three'
import { animals, type Animal } from '../game/archipelago'
import type { Mode } from '../game/contests'
import type { Player, World } from '../game/party'
import { makeActor, partyAssets, shadow, type Copy } from './partyAssets'
import { frontIsland, partyBoard } from './partyBoard'
import { partySky } from './partySky'
import { rescue } from './rescue'

const marks = [
  { x: -.48, z: 1.3, angle: -.086, scale: 1.44, spread: 0 },
  { x: -3.64, z: -.38, angle: .34, scale: .87, spread: -.11 },
  { x: 3.91, z: -.58, angle: -.34, scale: .79, spread: .03 },
  { x: 2.655, z: .12, angle: -.3, scale: .815, spread: .138 },
  { x: -2.31, z: .52, angle: .26, scale: .885, spread: -.225 },
  { x: 1.355, z: .78, angle: -.24, scale: .86, spread: .32 },
]

function cast(copy: Copy) {
  const root = frontIsland(copy)
  const crown = copy('Crown')
  const pail = copy('InkPail')
  const ring = copy('SunGate')
  root.add(crown, pail, ring)
  const picnic = copy('rilakkumaPicnic')
  const glints = [copy('rilakkumaGleam'), copy('rilakkumaGleam')]
  glints[0]!.position.set(.875, 1.415, .14)
  glints[1]!.position.set(-.66, 1.79, 0)
  picnic.add(...glints)
  crown.scale.setScalar(.86)
  crown.rotation.set(-.17, .04, -.14)
  pail.scale.setScalar(.61)
  pail.position.set(-1.79, .025, 2.07)
  ring.scale.setScalar(1.34)
  ring.position.set(-.36, 1.65, .23)
  ring.rotation.x = -.18
  const actors = animals.map((animal, i) => {
    const actor = makeActor(copy, animal)
    const holder = new Group()
    const spot = shadow(1.84, 1.23, .52)
    spot.position.y = .041
    holder.add(spot, actor.root)
    if (animal === 'rilakkuma') holder.add(picnic)
    root.add(holder)
    return { ...actor, holder, animal, index: i }
  })
  const ray = new Raycaster()
  const pointer = new Vector2()
  let chosen: Animal = animals[0]
  let changed = -100
  let rest = 0
  function pick(camera: OrthographicCamera, x: number, y: number) {
    const point = localPoint(x, y)
    pointer.set(point.x * 2 / viewport.width - 1, 1 - point.y * 2 / viewport.height)
    ray.setFromCamera(pointer, camera)
    const hit = ray.intersectObjects(actors.map(a => a.root), true)[0]
    if (!hit) return
    return actors.find(a => a.holder.getObjectById(hit.object.id))?.animal
  }
  function update(selected: Animal, mode: Mode, t: number, dt: number, reduced: boolean) {
    crown.visible = mode === 'crown'
    pail.visible = mode === 'paint'
    ring.visible = mode === 'race'
    const crownHeight = selected === 'bunny' ? 3.19 : selected === 'kiiroitori' ? 2.38 : 2.65
    pail.rotation.y = -.2 + Math.sin(t * 1.6) * .16
    if (chosen !== selected) {
      const first = actors.find(p => p.animal === chosen)!
      const next = actors.find(p => p.animal === selected)!
      first.index = next.index
      next.index = 0
      chosen = selected
      changed = t
      rest = 0
    }
    const lounge = selected === 'rilakkuma' && mode === 'rescue'
    if (reduced) rest = lounge ? 1 : 0
    else if (lounge && t - changed > .32) rest = Math.min(1, rest + dt * 1.82)
    else rest = Math.max(0, rest - dt * 3.4)
    const nap = MathUtils.smootherstep(rest, 0, 1)
    const spread = selected === 'kiiroitori' ? .49 : nap
    picnic.visible = nap > 0
    picnic.scale.setScalar(nap)
    glints.forEach((star, i) => {
      star.scale.setScalar((i ? .68 : 1) * (1 + .16 * Math.sin(t * 3.5 + i * 3)))
      star.rotation.z = .12 * Math.sin(t * 2 + i)
    })
    for (const { animal, holder, index, pose } of actors) {
      const mark = marks[index]!
      const main = index === 0
      const phase = (t + index * 2.3) % 7
      const jump = !reduced && main && t - changed < .48 ? .32 * Math.sin((t - changed) / .48 * Math.PI) : 0
      const size = animal === 'bunny' ? .917 : animal === 'kiiroitori' ? (main ? .96 : .87) : 1
      const s = mark.scale * size + (main ? .17 * nap : 0)
      const k = reduced || !holder.userData.placed ? 1 : 1 - Math.exp(-dt * 13)
      holder.position.x = MathUtils.lerp(holder.position.x, mark.x + mark.spread * spread, k)
      holder.position.z = MathUtils.lerp(holder.position.z, mark.z, k)
      holder.position.y = jump + .011
      holder.scale.setScalar(MathUtils.lerp(holder.scale.x, s, k))
      holder.rotation.y = mark.angle + (reduced ? 0 : Math.sin(t * 1.19 + index) * .115)
      if (main) crown.position.set(mark.x, crownHeight + jump + .053 * Math.sin(t * 2.5), mark.z)
      holder.userData.placed = true
      pose(reduced ? .13 : t + index, 0, !reduced && (main ? phase < 2 : phase < .99), jump > .03,
        false, false, main ? nap : 0)
    }
    root.rotation.y = reduced ? 0 : Math.sin(t * .29) * .056
    root.position.y = reduced ? 0 : Math.sin(t * .8) * .068
  }
  return { root, update, pick }
}

interface View {
  canvas: HTMLCanvasElement
  day: HTMLCanvasElement
  night: HTMLCanvasElement
  labels: HTMLElement
  lost: () => void
}
export async function createPartyScene({ canvas, day, night, labels, lost }: View) {
  const copy = await partyAssets()
  const scene = new Scene()
  const fog = new Fog('#caf9ff', 31, 59)
  scene.fog = fog
  const camera = new OrthographicCamera(-1, 1, 1, -1, .1, 90)
  const menu = cast(copy)
  const stage = partyBoard(copy, labels)
  const finale = rescue(copy)
  const sky = partySky(copy, day, night)
  const fill = new HemisphereLight(0xfffeff, 0xadc2ff, 1.95)
  const sun = new DirectionalLight(0xffefc8, 2.61)
  sun.position.set(-8, 14, 7)
  sun.castShadow = true
  sun.shadow.mapSize.set(1536, 1536)
  sun.shadow.normalBias = .022
  sun.shadow.bias = -.00034
  sun.shadow.radius = 2.3
  const rim = new DirectionalLight(0xffede1, 1.34)
  rim.position.set(3, 5, -6)
  scene.add(fill, sun, rim, menu.root, stage.root, sky.root, finale.root)

  const renderer = new WebGLRenderer({ canvas, alpha: true, antialias: true, powerPreference: 'high-performance' })
  renderer.shadowMap.enabled = true
  renderer.shadowMap.type = PCFShadowMap
  renderer.shadowMap.autoUpdate = false
  const reduced = matchMedia('(prefers-reduced-motion: reduce)')
  let ratio = viewport.width / viewport.height
  let lastHome = false, prev = 0, shadowTime = -1, dirty = true
  let choice: Animal | undefined
  let selection: Mode | undefined
  let slide = 0
  const nightHue = new Color('#426baf')
  const dayHue = new Color('#caf9ff')
  const target = new Vector3()
  const options = new AbortController()

  function size() {
    ratio = viewport.width / viewport.height
    dirty = true
    renderer.setPixelRatio(Math.min(devicePixelRatio, 2, Math.sqrt(2300000 / (viewport.width * viewport.height))))
    renderer.setSize(viewport.width, viewport.height, false)
  }
  function frameCamera(home: boolean, player: Player | undefined, dt: number, winner: boolean, playing: boolean) {
    const tall = ratio <= 1.08
    // 横握手机时两侧放提示，中央留出整片场地。等待区仍要为开始按钮留白。
    const wide = playing && ratio >= 1.55 && viewport.height <= 625
    const topPad = viewport.height <= 625 ? 120 : 153
    const bottomPad = viewport.height <= 625 ? 195 : viewport.height <= 754 ? 220 : 245
    const usable = Math.max(viewport.height * .47, viewport.height - topPad - bottomPad)
    const boardHeight = tall ? Math.max(16.45 * viewport.height / usable, 15.15 / ratio)
      : wide ? Math.max(16.75, 32 / ratio) : Math.max(viewport.height < 630 ? 22.95 : 20.45, 20.9 / ratio)
    const height = winner ? (tall ? Math.max(22, 11 / ratio) : Math.max(11.47, 17.2 / ratio)) : home
      ? tall ? Math.max(18.42, 10.55 / ratio) : Math.max(10.33, 16.54 / ratio)
      : boardHeight
    const width = height * ratio
    const angle = home || winner ? .302 : wide ? .798 : .935
    if (winner) {
      target.set(tall ? 0 : -width * .181, tall ? 1.12 - height * .248 : 1.165, 0)
    } else if (home) {
      target.set(tall ? 0 : -width * .181, tall ? 1.04 - height * .039 : .924, 0)
    } else if (player) {
      const destination = MathUtils.clamp(player.x * .67, Math.min(0, width * .5 - 10.32),
        Math.max(0, (player.x > 8 ? 17.1 : 10.32) - width * .45))
      slide = MathUtils.lerp(slide, destination, reduced.matches || lastHome ? 1 : 1 - Math.exp(-dt * 8))
      const rise = tall ? (bottomPad - topPad) * height / (2 * viewport.height * Math.sin(angle)) : 0
      target.set(slide, .09, rise)
    }
    Object.assign(camera, { left: -width / 2, right: width / 2, top: height / 2, bottom: -height / 2 })
    camera.position.copy(target)
    camera.position.y += Math.sin(angle) * 24
    camera.position.z += Math.cos(angle) * 24
    camera.lookAt(target)
    camera.updateProjectionMatrix()
    camera.updateMatrixWorld()
    if (dirty || lastHome !== home) {
      const s = home ? 6.1 : 11.2
      Object.assign(sun.shadow.camera, { left: -s, right: s, bottom: -s, top: s })
      sun.shadow.camera.updateProjectionMatrix()
    }
  }
  function draw(now: number, selected: Animal, mode: Mode, game?: World, player?: Player, paused = false) {
    const home = !game || !player
    if (!dirty && selected === choice && selection === mode && home === lastHome) {
      // 练习暂停时保留上一帧。转屏、改尺寸或切换动态偏好仍由 dirty 触发重绘。
      if (paused || (home && reduced.matches)) return
      if (now - prev < (home ? 32 : 15)) return
    }
    choice = selected
    selection = mode
    const dt = Math.min(.125, (now - prev) / 1000)
    const t = reduced.matches ? 0 : now / 1000
    prev = now
    const winner = game?.phase === 'win' && game.mode === 'rescue'
    frameCamera(home, player, dt, winner, game?.phase === 'play')
    menu.root.visible = home
    stage.root.visible = !home && !winner
    finale.root.visible = winner
    labels.hidden = winner || home
    if (!winner) finale.reset()
    let dark = 0
    if (home) {
      if (!lastHome) stage.clear()
      menu.update(selected, mode, t, dt, reduced.matches)
    } else if (winner) {
      dark = .64
      finale.update(game, t, reduced.matches)
    } else {
      dark = stage.update(game, player, camera, t, dt)
    }
    fill.intensity = winner ? 1.88 : 1.87 - dark * 1.18
    sun.intensity = winner ? 3.23 : 2.66 - dark * 2.27
    rim.intensity = 1.29 + .5 * dark
    fill.color.setRGB(1 - dark * .59, 1 - dark * .22, 1)
    sun.color.setRGB(1 - dark * .576, .88 - dark * .431, .645 + dark * .355)
    fog.color.copy(dayHue).lerp(nightHue, dark)
    sky.update(t, camera, home || winner, dark)
    if (dirty || home !== lastHome || (reduced.matches && home) || now - shadowTime > (home ? 84 : 48)) {
      renderer.shadowMap.needsUpdate = true
      shadowTime = now
    }
    renderer.render(scene, camera)
    lastHome = home
    dirty = false
  }

  size()
  const { signal } = options
  const observer = new ResizeObserver(() => { size(); sky.layout() })
  observer.observe(canvas)
  reduced.addEventListener('change', () => { dirty = true }, { signal })
  canvas.addEventListener('webglcontextlost', e => {
    e.preventDefault()
    observer.disconnect()
    options.abort()
    lost()
  }, { signal })

  function photo(title: HTMLImageElement) {
    if (!finale.root.visible) throw new Error('尚未迎来救援船')
    // 另取固定横幅镜头，只在点击保存时渲染。窄屏也能拍到所有伙伴。
    const camera = new OrthographicCamera(-8.4, 8.4, 5.25, -5.25, .1, 90)
    camera.position.set(-1.4, 1.18 + 24 * Math.sin(.292), 24 * Math.cos(.292))
    camera.lookAt(-1.4, 1.18, 0)
    camera.updateMatrixWorld()
    try {
      renderer.setPixelRatio(1)
      renderer.setSize(1600, 1000, false)
      sky.update(0, camera, true, .64)
      renderer.shadowMap.needsUpdate = true
      renderer.render(scene, camera)
      return finale.postcard(canvas, title)
    } finally {
      size()
    }
  }

  return {
    draw, photo,
    pick: (x: number, y: number) => menu.pick(camera, x, y),
  }
}
