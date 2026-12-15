import { fullscreen } from '../viewport'
import './style.css'
import './modes.css'
import { gamePath } from '../paths'
import { companions } from '../content/party'
import { animals, weatherAt, type Animal } from '../game/archipelago'
import type { Mode } from '../game/contests'
import { interaction, resultFor } from '../game/party'
import { codePattern, cleanName } from '../game/partyProtocol'
import { roomService } from '../game/partySites'
import { createPartyScene } from '../scene/partyScene'
import { createSound } from '../sound'
import { byId, controls } from './controls'
import { hud } from './hud'
import { manual, modePicker } from './modes'
import { online, practice, type Profile, type Session } from './session'

fullscreen(byId('expand'))

const url = new URL(location.href)
if (url.searchParams.has('letter')) location.replace(gamePath('postman/') + url.search)
let invitation = url.searchParams.get('room')?.toUpperCase() ?? ''
if (!codePattern.test(invitation)) invitation = ''

const canvas = byId<HTMLCanvasElement>('stage')
const room = byId<HTMLInputElement>('room')
const nickname = byId<HTMLInputElement>('nickname')
const play = createSound(byId('sound'))
const dialog = (id: string) => byId<HTMLDialogElement>(id)
let session: Session | undefined
let scene: Awaited<ReturnType<typeof createPartyScene>> | undefined
let cancel: (() => void) | undefined
let choice: Animal = 'penguin'
let mode: Mode = 'rescue'
let customName = ''
let toastTimer = 0
let frame = 0
let previous = performance.now()
let view: 'loading' | 'home' | 'match' | 'connecting' = 'loading'
try {
  const saved = localStorage.getItem('party:animal') as Animal
  if (animals.includes(saved)) choice = saved
  customName = cleanName(localStorage.getItem('party:nick') ?? '')
} catch { /* 禁用存储时仍然可以开房。 */ }

function say(message: string) {
  const inPlay = session?.game.phase === 'play'
  const el = byId(inPlay ? 'announcement' : 'toast')
  clearTimeout(toastTimer)
  byId('objective').hidden = inPlay
  byId(inPlay ? 'toast' : 'announcement').hidden = true
  el.textContent = message
  el.hidden = false
  toastTimer = window.setTimeout(() => {
    el.hidden = true
    byId('objective').hidden = false
  }, inPlay ? 1700 : 2300)
}
const display = hud(play, say)
const modal = () => document.querySelector('dialog[open]') !== null
const pad = controls(() => view === 'match' && !modal() && !document.hidden, () => {
  if (!session) return
  const { local, game } = session
  if (!local.hp) return say('等待伙伴靠近救援')
  if (interaction(game, local, weatherAt(game)).kind === 'none') {
    say(session.code && local.star && !local.relay ? '靠近前方空手的队友，就能传星' : '靠近木箱、倒下的伙伴或风中的绳桩')
  }
})

function profile(): Profile {
  return { name: customName || companions[choice].name, animal: choice, mode }
}

const picker = modePicker(selected => {
  mode = selected
  picker.display(mode)
  play('turn')
  if (!session || session.host !== session.me) return
  if (session.code) session.choose?.(mode)
  else enter(practice(profile()))
})
picker.display(mode)
function pickRound() {
  if (!session || session.host !== session.me || session.game.phase === 'play') return
  pad.reset()
  picker.choose(session.game.mode)
}
byId('roomMode').onclick = pickRound
byId('another').onclick = pickRound

function select(animal: Animal) {
  choice = animal
  const name = profile().name
  byId('myName').textContent = name
  byId('animal').textContent = companions[animal].label
  byId('edit').setAttribute('aria-label', name + '，修改昵称')
  try {
    localStorage.setItem('party:animal', animal)
    localStorage.setItem('party:nick', customName)
  } catch { /* 只在本页保留。 */ }
}
function rotate(step: number) {
  select(animals[(animals.indexOf(choice) + step + animals.length) % animals.length]!)
  play('turn')
}
function screen(value: typeof view) {
  document.body.dataset.view = view = value
  for (const id of ['loading', 'home', 'match', 'connecting']) byId(id).hidden = id !== view
  byId('tools').hidden = view !== 'home' && view !== 'match'
  byId('exit').hidden = view !== 'match'
  byId('network').hidden = true
  byId('invite').hidden = true
  byId('toast').hidden = true
  byId('announcement').hidden = true
  byId('objective').hidden = false
  byId('createText').textContent = invitation ? '加入 ' + invitation : '创建房间'
  canvas.style.cursor = ''
  pad.reset()
  for (const d of document.querySelectorAll<HTMLDialogElement>('dialog[open]')) d.close()
  if (document.activeElement instanceof HTMLElement) document.activeElement.blur()
}

function enter(next: Session) {
  session = next
  document.body.dataset.online = next.code ? 'yes' : 'no'
  display.reset()
  screen('match')
  if (next.code) history.replaceState(null, '', gamePath() + '?room=' + next.code)
  display.draw(next, performance.now())
  previous = performance.now()
}
function leave() {
  cancel?.()
  session?.close()
  session = undefined
  cancel = undefined
  display.reset()
  invitation = ''
  history.replaceState(null, '', gamePath())
  screen('home')
}
function connect(code = '') {
  if (view === 'match' || view === 'loading') return
  screen('connecting')
  const action = code ? '正在加入房间…' : '正在创建房间…'
  byId('progress').textContent = action
  byId('reconnect').hidden = true
  byId('cancel').textContent = '取消'
  const hooks = {
    ready: enter,
    status(message: string) {
      const el = byId('network')
      el.hidden = !message || !session
      if (el.textContent !== message) el.textContent = message
      if (!session && message) byId('progress').textContent = message
    },
    error(message: string) {
      const lastRoom = session?.code || code
      session = undefined
      display.reset()
      screen('connecting')
      byId('progress').textContent = message
      byId('cancel').textContent = '返回首页'
      byId('reconnect').hidden = false
      byId('reconnect').onclick = () => connect(lastRoom)
    },
  }
  try { cancel = online(profile(), code, hooks) }
  catch { hooks.error('此浏览器无法建立实时连接，可以在首页选择单人练习。') }
}

function open(id: string) {
  pad.reset()
  dialog(id).showModal()
}
byId('previous').onclick = () => rotate(-1)
byId('next').onclick = () => rotate(1)
byId('edit').onclick = () => {
  nickname.value = profile().name
  open('profile')
  nickname.focus()
  nickname.select()
}
byId('profileForm').onsubmit = event => {
  event.preventDefault()
  customName = cleanName(nickname.value)
  select(choice)
  dialog('profile').close()
}
byId('create').onclick = () => connect(invitation)
byId('newRoom').onclick = () => connect()
byId('join').onclick = () => {
  room.value = invitation
  byId('invalid').hidden = true
  open('entry')
  room.focus()
  room.select()
}
byId('joinForm').onsubmit = e => {
  e.preventDefault()
  let code = room.value.trim()
  try { code = new URL(code).searchParams.get('room') ?? '' } catch { /* 直接使用房间码。 */ }
  code = code.toUpperCase()
  if (codePattern.test(code)) return connect(code)
  const error = byId('invalid')
  error.textContent = '房间码由 6 位字母和数字组成，请核对后再试。'
  error.hidden = false
  room.focus()
}
byId('practice').onclick = () => enter(practice(profile()))
byId('cancel').onclick = leave
byId('return').onclick = leave
byId('exit').onclick = () => {
  if (!session) return
  byId('exitNote').textContent = !session.code ? '这局练习会结束。'
    : session.game.players.filter(p => p.online).length <= 1 ? '你是最后一名玩家，房间会关闭。'
      : session.me === session.host ? '下一位伙伴将成为房主。' : '伙伴们可以继续游戏。'
  open('confirmExit')
}
byId('quit').onclick = leave
byId('help').onclick = () => {
  manual(session?.game.mode ?? mode, session)
  open('manual')
}
for (const button of document.querySelectorAll<HTMLButtonElement>('.dismiss')) {
  button.onclick = () => button.closest('dialog')!.close()
}
for (const button of ['start', 'again']) {
  byId(button).onclick = () => {
    if (session?.host !== session?.me) return
    session?.start()
    pad.reset()
    byId(button).blur()
  }
}
const shareText = byId<HTMLInputElement>('shareText')
byId('invite').onclick = async () => {
  if (!session?.code) return
  const link = roomService(location.origin, import.meta.env.BASE_URL).invite(session.code)
  try {
    await navigator.clipboard.writeText(link)
    say('已复制邀请链接，发给朋友一起玩吧')
  } catch {
    shareText.value = link
    open('share')
    shareText.select()
  }
  byId('invite').blur()
}
byId('selectLink').onclick = () => shareText.select()
byId('savePhoto').onclick = () => {
  if (!scene || session?.game.phase !== 'win' || !resultFor(session.game.rescueResults, session.local)) return
  const note = byId('savedPhoto')
  const failed = () => {
    note.textContent = '没能保存合影，请检查浏览器的下载设置后重试。'
    note.hidden = false
  }
  try {
    scene.photo(document.querySelector<HTMLImageElement>('h1 img')!).toBlob(blob => {
      if (!blob) return failed()
      const link = document.createElement('a')
      link.href = URL.createObjectURL(blob)
      link.download = '浮岛生存派对-获救合影.png'
      link.click()
      setTimeout(() => URL.revokeObjectURL(link.href), 15000)
      play('shutter')
    })
  } catch { failed() }
}

window.addEventListener('keydown', e => {
  if (modal() || e.repeat || e.defaultPrevented || e.metaKey || e.altKey || e.ctrlKey) return
  if (view === 'home') {
    if (e.key === 'ArrowRight') rotate(1)
    else if (e.key === 'ArrowLeft') rotate(-1)
    else if (e.key === 'Enter' && e.target === document.body) byId('create').click()
  } else if (view === 'match') {
    if (e.key === 'Escape') {
      // 同一次按键的默认操作会把刚打开的原生对话框再次关掉。
      e.preventDefault()
      byId('exit').click()
    }
    if (e.key === 'Enter' && e.target === document.body && session?.game.phase === 'lobby') byId('start').click()
  }
})
canvas.onpointermove = e => {
  if (view !== 'home' || e.pointerType !== 'mouse') return
  canvas.style.cursor = scene?.pick(e.clientX, e.clientY) ? 'pointer' : ''
}
canvas.onclick = event => {
  if (view !== 'home') return
  const animal = scene?.pick(event.clientX, event.clientY)
  if (animal) {
    select(animal)
    play('turn')
  }
}

function tick(now: number) {
  const dt = Math.min(.35, Math.max(0, (now - previous) / 1000))
  previous = now
  const paused = !!session && !session.code && modal()
  if (session && !paused) {
    session.update(dt, pad.read)
    display.draw(session, now)
  }
  scene!.draw(now, choice, mode, session?.game, session?.local, paused && session?.game.phase === 'play')
  frame = requestAnimationFrame(tick)
}

function failed(lost: boolean) {
  cancelAnimationFrame(frame)
  cancel?.()
  session = undefined
  screen('loading')
  byId('loadText').textContent = lost ? '画面连接中断，重新加载可以恢复。'
    : '没有载入小岛。请检查网络，并确认浏览器支持 WebGL 2。'
  byId('reload').hidden = false
  byId('storyFallback').hidden = false
  byId('reload').onclick = () => lost ? location.reload() : void init()
}
async function init() {
  byId('reload').hidden = byId('storyFallback').hidden = true
  byId('loadText').textContent = '浮岛正在靠岸…'
  try {
    scene = await createPartyScene({ canvas, day: byId('day'), night: byId('night'), labels: byId('labels'), lost: () => failed(true) })
    select(choice)
    screen('home')
    tick(performance.now())
  } catch (error) {
    console.error('浮岛没有载入', error)
    failed(false)
  }
}
window.addEventListener('pagehide', () => cancel?.())
window.addEventListener('pageshow', e => { if (e.persisted && session?.code) leave() })
if (!url.searchParams.has('letter')) void init()
