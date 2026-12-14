import './style.css'
import { boxes, envelopePath, selectLetter } from './content/mail'
import { Delivery, type Phase } from './game/delivery'
import { createWorld } from './scene/world'
import { loadModel } from './scene/island'
import { grain } from './scene/sky'

const get = <T extends HTMLElement = HTMLElement>(id: string) => document.getElementById(id) as T
const screens = ['loading', 'reading', 'flying', 'choosing', 'delivered'] as const
const reduced = matchMedia('(prefers-reduced-motion: reduce)')
let trip: Delivery
let world: ReturnType<typeof createWorld> | undefined
type Screen = Phase | 'loading' | 'lighting'
let active: Screen = 'loading'
document.documentElement.style.setProperty('--grain', 'url(' + grain() + ')')

function show(screen: Screen) {
  active = screen
  document.body.dataset.screen = screen
  for (const name of screens) get(name).hidden = name !== screen
}

function focus(id: string) {
  get(id).focus({ preventScroll: true })
}

function depart() {
  trip.depart()
  if (reduced.matches) return arrive()
  show('flying')
  focus('skip')
}

function arrive() {
  if (trip.phase !== 'flying') return
  trip.arrive()
  world?.preparePicking()
  get('hint').textContent = '点选岛上的邮箱，或在下方选择投递'
  show('choosing')
  focus(boxes[0]!.id)
}

function deliver(id: string) {
  if (active !== 'choosing') return
  const outcome = trip.deliver(id)
  if (outcome.type === 'ignored') return
  if (outcome.type === 'retry') {
    get('hint').textContent = outcome.hint
    return
  }
  get('reward').textContent = (outcome.type === 'awarded' ? '获得邮戳' : '已收集邮戳') + ' · ' + trip.letter.stamp.name
  show('lighting')
}

function receipt() {
  show('delivered')
  get('delivered').querySelector('h2')!.focus({ preventScroll: true })
}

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
  trip.reread()
  show('reading')
  focus('depart')
})

function fail(message: string) {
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
  image.src = path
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
    trip ??= new Delivery(letter, boxes)
    for (const key of ['address', 'recipient', 'body', 'sender'] as const) {
      document.querySelectorAll('[data-field="' + key + '"]').forEach(el => { el.textContent = letter[key] })
    }
    get('clue').textContent = letter.body.trim().split('\n').at(-1)!
    get('reply').textContent = letter.reply ?? '灯塔亮了，岛上也亮起了灯。'
    const stamp = get<HTMLImageElement>('stamp')
    stamp.alt = letter.stamp.name + '纪念邮戳'
    stamp.src = letter.stamp.image
    step = '浮岛或信件插画没能装好。请检查网络后重试。'
    const [model] = await Promise.all([
      loadModel(), checkImage(envelopePath), checkImage('/postage.svg'), checkImage(letter.stamp.image),
    ])
    step = '无法显示浮岛。请使用支持 WebGL 2 的浏览器并开启硬件加速，再试一次。'
    const old = get<HTMLCanvasElement>('world')
    const canvas = old.cloneNode(false) as HTMLCanvasElement
    old.replaceWith(canvas)
    show(trip.phase === 'delivered' ? 'lighting' : trip.phase)
    world = createWorld(canvas, get('sky'), model, {
      phase: () => trip.phase, arrive, deliver, lit: receipt,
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
