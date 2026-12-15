import { reactions } from '../content/party'
import { emotes, normalize, type Emote } from '../game/archipelago'
import { idle, type Input } from '../game/party'
import { localPoint, turned } from '../viewport'
import { gamePath } from '../paths'

export const byId = <T extends HTMLElement = HTMLElement>(id: string) => document.getElementById(id) as T

export function controls(active: () => boolean, explain: () => void) {
  const down = new Set<string>()
  let joystick = { x: 0, z: 0 }
  const pad = byId('pad')
  const knob = byId('knob')
  const faces = byId('faces')
  const emote = byId('emote')
  let pointer: number | undefined
  let pending: Partial<Input> = {}

  function hideFaces() {
    faces.hidden = true
    emote.setAttribute('aria-expanded', 'false')
  }
  function toggleFaces() {
    if (!faces.hidden) return hideFaces()
    faces.hidden = false
    emote.setAttribute('aria-expanded', 'true')
  }
  function react(face: Emote) {
    pending.emote = face
    hideFaces()
  }
  emotes.forEach((face, i) => {
    const button = document.createElement('button')
    button.className = 'circle'
    const image = new Image()
    image.src = gamePath('party/' + face + '.svg')
    image.alt = reactions[face]
    const key = document.createElement('kbd')
    key.textContent = String(i + 1)
    button.append(image, key)
    button.onclick = () => react(face)
    faces.append(button)
  })
  emote.onclick = toggleFaces
  function releaseStick(event?: PointerEvent) {
    // 第二个触点也会收到隐式捕获和松开事件。只有操纵手指或全局重置能归中。
    if (event && event.pointerId !== pointer) return
    pointer = undefined
    joystick = { x: 0, z: 0 }
    knob.style.transform = ''
  }
  function steer(event: PointerEvent) {
    if (event.pointerId !== pointer) return
    const box = pad.getBoundingClientRect()
    const r = box.width * .34
    const center = localPoint(box.left + box.width / 2, box.top + box.height / 2)
    const point = localPoint(event.clientX, event.clientY)
    const x = (point.x - center.x) / r
    const z = (point.y - center.y) / r
    joystick = Math.hypot(x, z) < .1 ? { x: 0, z: 0 } : normalize(x, z)
    knob.style.transform = 'translate(' + joystick.x * r + 'px,' + joystick.z * r + 'px)'
  }
  pad.onpointerdown = event => {
    if (pointer !== undefined || !active()) return
    event.preventDefault()
    pointer = event.pointerId
    pad.setPointerCapture(pointer)
    steer(event)
  }
  pad.onpointermove = steer
  pad.onlostpointercapture = releaseStick
  pad.onpointercancel = releaseStick
  pad.onpointerup = releaseStick

  function press(action: 'jump' | 'use' | 'dash') {
    hideFaces()
    if (action === 'use') explain()
    pending[action] = true
  }
  for (const action of ['jump', 'use', 'dash'] as const) {
    const button = byId(action)
    button.addEventListener('pointerdown', e => {
      if (e.button === 0 && active()) {
        e.preventDefault()
        press(action)
      }
    })
    button.addEventListener('click', e => {
      if (!e.detail && active()) press(action)
    })
  }
  function reset() {
    releaseStick()
    hideFaces()
    down.clear()
    pending = {}
  }
  const keys = ['ArrowUp', 'KeyW', 'ArrowLeft', 'KeyA', 'ArrowRight', 'KeyD', 'ArrowDown', 'KeyS']
  window.addEventListener('keydown', event => {
    if (!active() || event.altKey || event.ctrlKey || event.metaKey) return
    const code = event.code
    if (keys.includes(code)) {
      down.add(code)
      event.preventDefault()
      return
    }
    if (event.repeat) return
    if (code === 'Escape' && !faces.hidden) {
      hideFaces()
      event.preventDefault()
      return
    }
    if (code === 'Space' && event.target instanceof HTMLButtonElement && event.target.matches(':focus-visible')) return
    if (code === 'Space') press('jump')
    else if (code === 'KeyE') press('use')
    else if (code === 'KeyQ') toggleFaces()
    else if (code === 'ShiftLeft' || code === 'ShiftRight') press('dash')
    else if (/^Digit[1-4]$/.test(code)) react(emotes[Number(code.slice(-1)) - 1]!)
    else return
    event.preventDefault()
  })
  window.addEventListener('keyup', e => down.delete(e.code))
  turned.addEventListener('change', reset)
  window.addEventListener('blur', reset)
  document.addEventListener('visibilitychange', reset)
  function read(): Input {
    if (!active()) return idle
    const x = joystick.x + Number(down.has('ArrowRight') || down.has('KeyD')) - Number(down.has('ArrowLeft') || down.has('KeyA'))
    const z = joystick.z + Number(down.has('ArrowDown') || down.has('KeyS')) - Number(down.has('ArrowUp') || down.has('KeyW'))
    const input = { ...normalize(x, z), ...pending }
    pending = {}
    return input
  }
  return { read, reset }
}
