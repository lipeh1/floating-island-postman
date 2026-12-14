import {
  LineSegments, MathUtils, Mesh, PCFShadowMap, PerspectiveCamera, Scene, Sprite, Vector2,
  WebGLRenderer, type Group,
} from 'three'
import type { Phase } from '../game/delivery'
import { Flight, flyingView, islandView, mix, postView, type Frame } from './flight'
import { buildIsland } from './island'
import { paintSky } from './sky'

interface Controls {
  phase: () => Phase
  deliver: (id: string) => void
  arrive: () => void
  lost: () => void
  lit: () => void
}

export function createWorld(canvas: HTMLCanvasElement, sky: HTMLCanvasElement, model: Group, controls: Controls) {
  const reduced = matchMedia('(prefers-reduced-motion: reduce)')
  const scene = new Scene()
  const island = buildIsland(scene, model)
  const camera = new PerspectiveCamera(32, 1, .1, 320)
  const flight = new Flight(island.plane)
  camera.add(flight.group)
  scene.add(camera)
  const renderer = new WebGLRenderer({ canvas, alpha: true, antialias: true })
  renderer.shadowMap.enabled = true
  renderer.shadowMap.type = PCFShadowMap
  renderer.shadowMap.autoUpdate = false
  renderer.shadowMap.needsUpdate = true
  let width = 0, height = 0
  let time = 0, finishTime = 0, last = performance.now()
  let previous: Phase | undefined
  let dirty = true
  let stopped = false
  let waitingForLight = false
  const keys = new Set<string>()
  const inputs = new AbortController()
  const options = { signal: inputs.signal }

  function resize() {
    width = Math.max(1, canvas.clientWidth)
    height = Math.max(1, canvas.clientHeight)
    renderer.setPixelRatio(Math.min(2, window.devicePixelRatio, Math.sqrt(3200000 / (width * height))))
    renderer.setSize(width, height, false)
    paintSky(sky, width, height)
    dirty = true
  }

  function position(frame: Frame) {
    const d = frame.size / (2 * Math.tan(Math.PI * 16 / 180))
    const horizontal = Math.cos(frame.elevation) * d
    camera.position.set(horizontal * Math.sin(frame.azimuth),
      frame.y + d * Math.sin(frame.elevation), frame.z + horizontal * Math.cos(frame.azimuth))
    camera.lookAt(0, frame.y, frame.z)
    camera.setViewOffset(width, height, width * (.5 - frame.u), height * (.5 - frame.v), width, height)
    camera.updateMatrixWorld()
  }

  function preparePicking() {
    // 跳过飞行时，同一帧内就可能有投递输入，先让射线使用抵达镜头。
    position(postView(width / height))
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
    // 高刷新率屏幕上，读信和回执的缓慢漂浮无需每帧重绘。
    const fps = phase === 'flying' || waitingForLight ? 60 : 30
    if (phase === previous && !dirty && now - last < 1000 / fps - 1) return
    const dt = Math.min(.25, Math.max(0, (now - last) / 1000))
    last = now
    const still = reduced.matches
    if (phase !== previous) {
      dirty = true
      highlight()
      if (phase === 'flying') flight.reset()
      if (phase === 'delivered') {
        finishTime = time
        waitingForLight = true
      }
      previous = phase
    }
    if (!dirty && (still || phase === 'choosing')) return
    dirty = false
    time += dt
    const aspect = width / height
    const tall = aspect <= .97
    const drift = still ? 0 : time
    const delivered = phase === 'delivered'
    const elapsed = delivered ? (still ? 10 : time - finishTime) : 0
    let view: Frame
    if (phase === 'flying') {
      const p = still ? 1 : flight.advance(dt, Number(keys.has('ArrowRight')) - Number(keys.has('ArrowLeft')))
      view = flyingView(aspect, tall, p)
      if (p >= 1) controls.arrive()
    } else if (phase === 'choosing') {
      view = postView(aspect)
    } else {
      const wide = islandView(aspect, tall, delivered)
      if (tall && height < 630 && !delivered) {
        wide.v = .218
        wide.size = Math.max(wide.size, 30.5)
      }
      wide.azimuth += Math.sin(drift * .27) * .055
      wide.y += Math.sin(drift * .84) * .079
      view = delivered ? mix(postView(aspect), wide, MathUtils.smootherstep(elapsed, 0, 2.12)) : wide
    }
    position(view)
    flight.group.visible = phase === 'reading' || phase === 'flying'
    if (flight.group.visible) flight.pose(view, aspect, tall, drift, phase === 'flying')
    const allLit = island.illuminate(elapsed, drift)
    renderer.render(scene, camera)
    if (waitingForLight && allLit) {
      waitingForLight = false
      controls.lit()
    }
  }

  function pick(e: PointerEvent) {
    const rect = canvas.getBoundingClientRect()
    const point = new Vector2((e.clientX - rect.left) / width * 2 - 1, 1 - (e.clientY - rect.top) / height * 2)
    if (controls.phase() === 'flying') flight.steer(point.x / Math.min(.62, .88 * height / width))
    if (controls.phase() === 'choosing') return island.pick(point, camera)
  }

  let down: string | undefined
  canvas.addEventListener('pointermove', e => {
    if (e.isPrimary) {
      const id = pick(e)
      if (controls.phase() === 'choosing') highlight(id)
    }
  }, options)
  canvas.addEventListener('pointerdown', e => {
    if (e.isPrimary && e.button === 0) down = pick(e)
  }, options)
  canvas.addEventListener('pointerup', e => {
    if (!e.isPrimary || e.button !== 0) return
    const id = pick(e)
    if (id && id === down) controls.deliver(id)
    down = undefined
  }, options)
  canvas.addEventListener('pointerleave', () => highlight(), options)
  canvas.addEventListener('pointercancel', () => { down = undefined }, options)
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
    dispose() {
      stopped = true
      renderer.setAnimationLoop(null)
      observer.disconnect()
      inputs.abort()
      scene.traverse(node => {
        if (!(node instanceof Mesh || node instanceof Sprite || node instanceof LineSegments)) return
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
