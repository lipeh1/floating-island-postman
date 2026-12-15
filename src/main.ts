import { localPoint, turned } from './viewport'
import './style.css'
import './journal.css'
import { gamePath } from './paths'
import { boxes, envelopePath, selectLetter } from './content/mail'
import { views, type View } from './content/views'
import { Album } from './game/album'
import { claimStamp } from './stampClaim'
import { Delivery, type Phase } from './game/delivery'
import { createWorld } from './scene/world'
import { loadModel } from './scene/island'
import { grain } from './scene/sky'
import { createJournal } from './journal'
import { createSound } from './sound'

const get = <T extends HTMLElement = HTMLElement>(id: string) => document.getElementById(id) as T
const screens = ['loading', 'reading', 'flying', 'choosing', 'delivered', 'album'] as const
const reduced = matchMedia('(prefers-reduced-motion: reduce)')
let trip: Delivery
let album: Album
let stampReady = Promise.resolve()
let world: ReturnType<typeof createWorld> | undefined
type Screen = Phase | 'loading' | 'lighting' | 'album'
let active: Screen = 'loading'
document.documentElement.style.setProperty('--grain', 'url(' + grain() + ')')
const play = createSound(get('sound'))
const journal = createJournal({
  album: () => album,
  refresh: () => world?.invalidate(),
  print: (page, angle) => world!.postcard(page, angle, get('stamp')),
  play,
})

const tokens = views.map(view => {
  const token = document.createElement('img')
  token.alt = view.name
  token.src = gamePath(view.image)
  get('flightCards').append(token)
  return token
})

let clearPickup = 0

window.addEventListener('storage', event => {
  if (!album || !event.key || (event.key !== album.key && !event.key.startsWith(album.key + ':'))) return
  album.refresh()
  if (active === 'album') journal.sync()
  if (active === 'flying') tokens.forEach((token, i) => token.classList.toggle('found', album.has(views[i]!.id)))
  world?.invalidate()
})

function pass(view: View, fresh: boolean) {
  const isNew = album.collect(view.id)
  play(fresh ? 'star' : 'breeze')
  tokens[views.indexOf(view)]!.classList.add('found')
  const note = get('pickup')
  note.textContent = isNew ? '收进手册 · ' + view.name : '顺风加速'
  clearTimeout(clearPickup)
  clearPickup = window.setTimeout(() => { note.textContent = '' }, 1650)
}

function show(screen: Screen) {
  active = screen
  document.body.dataset.screen = screen
  for (const name of screens) get(name).hidden = name !== screen
  get('sound').hidden = screen === 'loading' || screen === 'lighting'
}

function focus(id: string) {
  get(id).focus({ preventScroll: true })
}

function depart() {
  if (active !== 'reading') return
  play('depart')
  world?.launch()
  trip.depart()
  if (reduced.matches) return arrive()
  tokens.forEach((token, i) => token.classList.toggle('found', album.has(views[i]!.id)))
  get('pickup').textContent = ''
  show('flying')
  focus('skip')
}

function arrive() {
  if (trip.phase !== 'flying') return
  trip.arrive()
  world?.preparePicking()
  get('hint').textContent = '拖动信件到邮箱，或点选投递'
  show('choosing')
  focus(boxes[0]!.id)
}

function deliver(id: string, from?: { x: number; y: number }) {
  if (active !== 'choosing') return
  if (dragging !== undefined) release()
  const outcome = trip.deliver(id)
  if (outcome.type === 'ignored') return
  toss(id, outcome.type === 'retry', from)
  if (outcome.type === 'retry') {
    play('miss')
    get('hint').textContent = outcome.hint
    return
  }
  // 投递状态已同步锁定。各页在同一把锁内读取最新存档，只有首次写入者显示获得邮戳。
  stampReady = claimStamp(album).then(first => {
    get('reward').textContent = (first ? '获得邮戳' : '已收集邮戳') + ' · ' + trip.letter.stamp.name
  })
  play('mail')
  show('lighting')
}

async function receipt() {
  await stampReady
  if (active !== 'lighting') return
  play('lamp')
  show('delivered')
  get('delivered').querySelector('h2')!.focus({ preventScroll: true })
}

const dragMail = get('dragMail')
const inFlight = get('inFlight')
let dragging: number | undefined
let animation: Animation | undefined
let center = { x: 0, y: 0 }
let over: string | undefined
let previousHint = ''

function cancelToss() {
  animation?.cancel()
  dragMail.style.opacity = ''
  inFlight.hidden = true
}

function toss(id: string, missed: boolean, from?: { x: number; y: number }) {
  cancelToss()
  if (reduced.matches || !world) return
  const rect = dragMail.getBoundingClientRect()
  const origin = localPoint(rect.left + rect.width / 2, rect.top + rect.height / 2)
  const slot = world.slot(id)
  const start = from ?? origin
  const at = (x: number, y: number, size: number, r: number) =>
    'translate(' + x + 'px,' + y + 'px) translate(-50%,-50%) rotate(' + r + 'deg) scale(' + size + ')'
  const arrival = at(slot.x, slot.y, .48, 0)
  const frames = [
    { transform: at(start.x, start.y, 1, 0) },
    { transform: at((start.x + slot.x) / 2, (start.y + slot.y) / 2 - 55, .92, -15) },
    { transform: arrival },
    { transform: missed ? at(slot.x, slot.y - 37, .78, 18) : at(slot.x, slot.y, .1, 0) },
    { transform: missed ? at(origin.x, origin.y, 1, 0) : at(slot.x, slot.y, 0, 0) },
  ]
  inFlight.hidden = false
  if (missed) dragMail.style.opacity = '0'
  animation = inFlight.animate(frames, { duration: missed ? 580 : 440, easing: 'ease-out' })
  animation.onfinish = cancelToss
}

function release() {
  dragging = undefined
  if (over) get('hint').textContent = previousHint
  over = undefined
  dragMail.style.transform = ''
  dragMail.classList.remove('dragging')
  world?.highlight()
}
dragMail.addEventListener('pointerdown', event => {
  if (!event.isPrimary || event.button !== 0 || active !== 'choosing') return
  cancelToss()
  previousHint = get('hint').textContent ?? ''
  dragging = event.pointerId
  const rect = dragMail.getBoundingClientRect()
  center = localPoint(rect.left + rect.width / 2, rect.top + rect.height / 2)
  dragMail.setPointerCapture(event.pointerId)
  dragMail.classList.add('dragging')
})
dragMail.addEventListener('pointermove', event => {
  if (event.pointerId !== dragging) return
  const point = localPoint(event.clientX, event.clientY)
  const dx = point.x - center.x
  const dy = point.y - center.y
  dragMail.style.transform = 'translate(' + dx + 'px,' + dy + 'px)'
  const id = world?.hitAt(event.clientX, event.clientY)
  if (over !== id) {
    over = id
    world?.highlight(id)
    const selected = boxes.find(box => box.id === id)
    get('hint').textContent = selected ? '松开，投进' + selected.name : previousHint
  }
})
dragMail.addEventListener('pointerup', event => {
  if (event.pointerId !== dragging) return
  const id = world?.hitAt(event.clientX, event.clientY)
  release()
  if (id) deliver(id, localPoint(event.clientX, event.clientY))
  else get('hint').textContent = '把信拖到红色或蓝色邮箱上再松手'
})
turned.addEventListener('change', release)
dragMail.addEventListener('lostpointercapture', () => { if (dragging !== undefined) release() })

// 只拦截游戏中的单指拖动，避免快速松手时浏览器识别为惯性滚动，吞掉下一次按钮点击。
function takeDrag(surface: HTMLElement) {
  surface.addEventListener('touchmove', event => {
    if (event.touches.length === 1 && event.cancelable) event.preventDefault()
  }, { passive: false })
}
takeDrag(dragMail)

function openBook() {
  if (active !== 'reading' && active !== 'delivered') return
  play('turn')
  show('album')
  journal.open()
}
function closeBook() {
  if (active !== 'album') return
  play('turn')
  show(trip.phase)
  world?.invalidate()
  focus(trip.phase === 'reading' ? 'book' : 'openBook')
}
get('book').addEventListener('click', openBook)
get('openBook').addEventListener('click', openBook)
get('closeBook').addEventListener('click', closeBook)

for (const [i, box] of boxes.entries()) {
  const button = get(box.id)
  button.querySelector('span')!.textContent = box.name
  button.addEventListener('click', () => deliver(box.id))
  button.addEventListener('focus', () => world?.highlight(box.id))
  button.addEventListener('blur', () => world?.highlight())
  button.addEventListener('mouseenter', () => world?.highlight(box.id))
  button.addEventListener('mouseleave', () => world?.highlight())
  document.addEventListener('keydown', event => {
    if (!event.repeat && !event.ctrlKey && !event.altKey && !event.metaKey && event.key === String(i + 1)) deliver(box.id)
  })
}

document.addEventListener('keydown', event => {
  document.body.classList.add('keys')
  if (get<HTMLDialogElement>('afterword').open || event.metaKey || event.ctrlKey || event.altKey) return
  if (active === 'album') {
    if (event.key === 'Escape') closeBook()
    else journal.key(event)
    return
  }
  if (active === 'reading' && event.target === document.body && ['Enter', ' '].includes(event.key) && !event.repeat) {
    event.preventDefault()
    depart()
    return
  }
  if (event.repeat && (event.key === 'Enter' || event.key === ' ')) event.preventDefault()
  if (active === 'choosing' && (event.key === 'ArrowRight' || event.key === 'ArrowLeft')) {
    event.preventDefault()
    focus(boxes[event.key === 'ArrowLeft' ? 0 : 1]!.id)
  }
})
document.addEventListener('pointerdown', () => document.body.classList.remove('keys'))

get('depart').addEventListener('click', depart)
get('skip').addEventListener('click', arrive)
get('again').addEventListener('click', () => {
  if (active !== 'delivered') return
  trip.reread()
  show('reading')
  focus('depart')
})

function fail(message: string) {
  get<HTMLDialogElement>('afterword').close()
  cancelToss()
  release()
  world?.dispose()
  world = undefined
  show('loading')
  get('status').textContent = message
  get('retry').hidden = false
  focus('retry')
}

async function checkImage(path: string) {
  const image = new Image()
  const timeout = window.setTimeout(() => image.removeAttribute('src'), 20000)
  image.src = gamePath(path)
  try {
    await image.decode()
  } finally {
    clearTimeout(timeout)
  }
}

async function start() {
  get('retry').hidden = true
  get('status').textContent = '正在装好邮袋…'
  let step = '无法读取这封信，请检查信件地址或返回默认来信。'
  try {
    const letter = selectLetter(new URLSearchParams(location.search).get('letter'))
    if (!album) {
      try { album = new Album(letter.stamp.id, localStorage) }
      catch { album = new Album(letter.stamp.id) }
    }
    trip ??= new Delivery(letter, boxes, album.hasStamp)
    for (const key of ['address', 'recipient', 'body', 'sender'] as const) {
      document.querySelectorAll('[data-field="' + key + '"]').forEach(el => { el.textContent = letter[key] })
    }
    get('clue').textContent = letter.body.trim().split('\n').at(-1)!
    get('reply').textContent = letter.reply ?? '灯塔亮了，岛上也亮起了灯。'
    get('epilogue').textContent = letter.afterword ?? ''
    const stamp = get<HTMLImageElement>('stamp')
    stamp.alt = letter.stamp.name + '纪念邮戳'
    stamp.src = gamePath(letter.stamp.image)
    get<HTMLImageElement>('bookStamp').src = stamp.src
    step = '浮岛或信件插画没能装好。请检查网络后重试。'
    const [model] = await Promise.all([
      loadModel(), checkImage(envelopePath), checkImage('/postage.svg'), checkImage(letter.stamp.image),
      ...views.map(view => checkImage(view.image)),
    ])
    step = '无法显示浮岛。请使用支持 WebGL 2 的浏览器并开启硬件加速，再试一次。'
    const old = get<HTMLCanvasElement>('world')
    const canvas = old.cloneNode(false) as HTMLCanvasElement
    takeDrag(canvas)
    old.replaceWith(canvas)
    show(trip.phase === 'delivered' ? 'lighting' : trip.phase)
    world = createWorld(canvas, get('sky'), get('trails'), model, {
      phase: () => trip.phase, arrive, deliver, lit: receipt,
      pass, complete: () => album.complete,
      angle: journal.angle, turn: journal.turn,
      view: () => active === 'album' && album.hasStamp ? journal.page() : undefined,
      lost: () => fail('画面连接中断了。信件和邮戳还在，请重新加载。'),
    })
    if (trip.phase === 'choosing') focus(boxes[0]!.id)
  } catch (error) {
    console.error(error)
    fail(step)
  }
}

get('retry').addEventListener('click', () => {
  if (!trip) history.replaceState(null, '', location.pathname)
  void start()
})
void start()
