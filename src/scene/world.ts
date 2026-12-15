import { localPoint, turned } from '../viewport'
import {
  InstancedMesh, LineSegments, MathUtils, Mesh, PCFShadowMap, PerspectiveCamera, Scene, Sprite, Vector2, Vector3,
  WebGLRenderer, type Group,
} from 'three'
import type { Phase } from '../game/delivery'
import type { View } from '../content/views'
import { Route } from '../game/route'
import { Flight, flyingView, islandView, mix, postView, type Frame } from './flight'
import { buildIsland } from './island'
import { paintSky, streaks } from './sky'
import { travelers } from './travelers'
import { albumView, printCard } from './postcard'

interface Controls {
  phase: () => Phase
  deliver: (id: string) => void
  arrive: () => void
  lost: () => void
  lit: () => void
  pass: (view: View, fresh: boolean) => void
  view: () => View | undefined
  complete: () => boolean
  angle: () => number
  turn: (value: number) => void
}

export function createWorld(canvas: HTMLCanvasElement, sky: HTMLCanvasElement, trails: HTMLCanvasElement, model: Group, controls: Controls) {
  const reduced = matchMedia('(prefers-reduced-motion: reduce)')
  const scene = new Scene()
  const camera = new PerspectiveCamera(32, 1, .1, 320)
  const cast = travelers(model, scene, camera)
  const island = buildIsland(scene, model)
  const flight = new Flight(island.plane)
  camera.add(flight.group)
  scene.add(camera)
  const renderer = new WebGLRenderer({ canvas, alpha: true, antialias: true })
  renderer.shadowMap.enabled = true
  renderer.shadowMap.type = PCFShadowMap
  renderer.shadowMap.autoUpdate = false
  renderer.shadowMap.needsUpdate = true
  let width = 0, height = 0
  let time = 0, lightingStartedAt = 0, last = performance.now()
  let previous: Phase | undefined
  let backdrop: View | undefined
  let dirty = true
  let stopped = false
  let waitingForLight = false
  let swivel = 0
  let drag: { x: number; initial: number } | undefined
  const keys = new Set<string>()
  const inputs = new AbortController()
  const options = { signal: inputs.signal }

  function resize() {
    width = Math.max(1, canvas.clientWidth)
    height = Math.max(1, canvas.clientHeight)
    renderer.setPixelRatio(Math.min(2, window.devicePixelRatio, Math.sqrt(3200000 / (width * height))))
    renderer.setSize(width, height, false)
    backdrop = controls.view()
    paintSky(sky, width, height, backdrop?.id)
    trails.width = width
    trails.height = height
    if (controls.phase() === 'choosing') frameMail()
    dirty = true
  }

  function position(frame: Frame, w = width, h = height) {
    const d = frame.size / (2 * Math.tan(Math.PI * 16 / 180))
    const horizontal = Math.cos(frame.elevation) * d
    camera.position.set(horizontal * Math.sin(frame.azimuth),
      frame.y + d * Math.sin(frame.elevation), frame.z + horizontal * Math.cos(frame.azimuth))
    camera.lookAt(0, frame.y, frame.z)
    camera.setViewOffset(w, h, w * (.5 - frame.u), h * (.5 - frame.v), w, h)
    camera.updateMatrixWorld()
  }

  function frameMail() {
    position(postView(width / height))
    const chest = new Vector3(0, .503, 4.36).project(camera)
    document.body.style.setProperty('--mail-y', (1 - chest.y) * 50 + '%')
  }

  function preparePicking() {
    keys.clear()
    drag = undefined
    // 跳过飞行时，同一帧内就可能有投递输入，先让射线使用抵达镜头。
    frameMail()
    // 即使重玩、抵达和投递都挤进两次重绘之间，也要开启新一轮点灯。
    previous = undefined
    dirty = true
  }

  function highlight(id?: string) {
    canvas.style.cursor = id ? 'pointer' : ''
    island.highlight(id)
    dirty = true
  }

  function draw(now: number) {
    if (stopped) return
    const phase = controls.phase()
    const page = controls.view()
    if (page !== backdrop) {
      backdrop = page
      paintSky(sky, width, height, page?.id)
    }
    // 高刷新率屏幕上，读信和回执的缓慢漂浮无需每帧重绘。
    const fps = phase === 'flying' || waitingForLight ? 60 : 30
    if (phase === previous && !dirty && now - last < 1000 / fps - 1) return
    const dt = Math.min(.25, Math.max(0, (now - last) / 1000))
    last = now
    const still = reduced.matches
    if (phase !== previous) {
      dirty = true
      highlight()
      if (phase === 'delivered') {
        lightingStartedAt = now
        waitingForLight = true
      }
      previous = phase
    }
    if (!dirty && still) return
    dirty = false
    time += dt
    const aspect = width / height
    const tall = aspect <= .97
    const drift = still ? 0 : time
    const delivered = phase === 'delivered'
    // 飞行输入仍按限幅步长计算。点灯按实际时间推进，掉帧或切回页面都能及时看到回执。
    const lightingSeconds = delivered ? Math.max(0, now - lightingStartedAt) / 1000 : 0
    const elapsed = page || (delivered && still) ? 10 : lightingSeconds
    let view: Frame
    if (page) {
      view = albumView(aspect, page, controls.angle(), false, height)
    } else if (phase === 'flying') {
      const passed = flight.route.advance(dt, Number(keys.has('ArrowRight')) - Number(keys.has('ArrowLeft')))
      if (passed) controls.pass(passed.gate.view, passed.fresh)
      const p = still ? 1 : flight.route.progress
      view = flyingView(aspect, tall, p)
      if (p >= 1) controls.arrive()
    } else if (phase === 'choosing') {
      view = postView(aspect)
    } else {
      const wide = islandView(aspect, tall, delivered)
      if (tall && height < 630 && !delivered) {
        wide.v = .204
        wide.size = Math.max(wide.size, 33.2)
      }
      wide.azimuth += Math.sin(drift * .27) * .055 + swivel
      wide.y += Math.sin(drift * .84) * .079
      view = delivered ? mix(postView(aspect), wide, MathUtils.smootherstep(elapsed, 0, 2.12)) : wide
    }
    position(view)
    flight.group.visible = !page && (phase === 'reading' || phase === 'flying')
    if (flight.group.visible) flight.pose(view, aspect, tall, drift, phase === 'flying')
    const p = flight.route.progress
    cast.pose(view, aspect, drift, phase, p, elapsed, page?.id, flight.glider)
    streaks(trails, drift, page ? page.id === 'stars' : (phase === 'flying' && p > .601 && p < .88) ||
      (delivered && controls.complete()), phase === 'flying' ? p : undefined)
    const allLit = island.illuminate(elapsed, drift, page?.id)
    renderer.render(scene, camera)
    if (waitingForLight && allLit) {
      waitingForLight = false
      controls.lit()
    }
  }

  function hitAt(x: number, y: number) {
    const pos = localPoint(x, y)
    const point = new Vector2(pos.x / width * 2 - 1, 1 - pos.y / height * 2)
    if (controls.phase() === 'flying') flight.route.steer(point.x / Math.min(.62, .88 * height / width))
    if (controls.phase() === 'choosing') return island.pick(point, camera)
  }

  let down: string | undefined
  canvas.addEventListener('pointermove', e => {
    if (e.isPrimary) {
      if (drag) {
        const delta = (localPoint(e.clientX, e.clientY).x - drag.x) / width
        if (controls.view()) controls.turn(drag.initial + delta * 3.5)
        else swivel = MathUtils.clamp(drag.initial - delta * 3.25, -1.38, 1.38)
        dirty = true
        return
      }
      const id = hitAt(e.clientX, e.clientY)
      if (controls.phase() === 'choosing') highlight(id)
    }
  }, options)
  canvas.addEventListener('pointerdown', e => {
    if (!e.isPrimary || e.button !== 0) return
    if (controls.phase() === 'reading' || controls.phase() === 'delivered') {
      drag = { x: localPoint(e.clientX, e.clientY).x, initial: controls.view() ? controls.angle() : swivel }
      if (e.isTrusted) canvas.setPointerCapture(e.pointerId)
    } else down = hitAt(e.clientX, e.clientY)
  }, options)
  canvas.addEventListener('pointerup', e => {
    if (!e.isPrimary || e.button !== 0) return
    drag = undefined
    const id = hitAt(e.clientX, e.clientY)
    if (id && id === down) controls.deliver(id)
    down = undefined
  }, options)
  canvas.addEventListener('pointerleave', () => highlight(), options)
  const cancelDrag = () => { down = undefined; drag = undefined }
  canvas.addEventListener('pointercancel', cancelDrag, options)
  turned.addEventListener('change', cancelDrag, options)
  window.addEventListener('keydown', e => {
    if (controls.phase() === 'flying' && ['ArrowLeft', 'ArrowRight'].includes(e.key)) {
      e.preventDefault()
      keys.add(e.key)
    }
  }, options)
  window.addEventListener('keyup', e => keys.delete(e.key), options)
  window.addEventListener('blur', () => keys.clear(), options)
  reduced.addEventListener('change', () => { dirty = true }, options)
  canvas.addEventListener('webglcontextlost', event => {
    event.preventDefault()
    controls.lost()
  }, options)
  const observer = new ResizeObserver(resize)
  observer.observe(canvas)
  resize()
  draw(last)
  renderer.setAnimationLoop(draw)
  return {
    highlight,
    preparePicking,
    hitAt,
    invalidate() {
      dirty = true
      drag = undefined
    },
    launch() {
      flight.route = new Route()
      swivel = 0
      drag = undefined
      dirty = true
    },
    slot(id: string) {
      const point = island.slot(id, camera)
      return { x: (1 + point.x) * width / 2, y: (1 - point.y) * height / 2 }
    },
    postcard(page: View, angle: number, stamp: HTMLImageElement) {
      // 在同一渲染器上临时构图，保证导出的图片不受窗口尺寸和界面遮挡影响。
      const photo = document.createElement('canvas')
      const stars = document.createElement('canvas')
      stars.width = 1600
      stars.height = 1000
      const view = albumView(1.6, page, angle, true)
      const t = reduced.matches ? 0 : time
      paintSky(photo, 1600, 1000, page.id, 1)
      streaks(stars, t, page.id === 'stars')
      const c = photo.getContext('2d')!
      c.drawImage(stars, 0, 0)
      const ratio = renderer.getPixelRatio()
      try {
        renderer.setPixelRatio(1)
        renderer.setSize(1600, 1000, false)
        position(view, 1600, 1000)
        flight.group.visible = false
        cast.pose(view, 1.6, t, 'delivered', 0, 10, page.id)
        island.illuminate(10, t, page.id)
        renderer.render(scene, camera)
        c.drawImage(canvas, 0, 0)
      } finally {
        renderer.setPixelRatio(ratio)
        renderer.setSize(width, height, false)
        dirty = true
        draw(performance.now())
      }
      return printCard(photo, page, stamp)
    },
    dispose() {
      stopped = true
      renderer.setAnimationLoop(null)
      observer.disconnect()
      inputs.abort()
      scene.traverse(node => {
        if (!(node instanceof Mesh || node instanceof Sprite || node instanceof LineSegments)) return
        if (node instanceof InstancedMesh) node.dispose()
        node.geometry.dispose()
        for (const m of [node.material].flat()) {
          m.map?.dispose()
          m.dispose()
        }
      })
      renderer.dispose()
    },
  }
}
