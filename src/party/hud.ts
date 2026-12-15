import { notices } from '../content/party'
import { LENGTH, LIMIT, weatherAt } from '../game/archipelago'
import { interaction, lightProgress, WET_LIMIT } from '../game/party'
import type { createSound } from '../sound'
import { byId } from './controls'
import type { Session } from './session'

const actions = {
  revive: '救起', pass: '传星', take: '搬箱', put: '放下', hook: '抓紧', unhook: '松手', none: '互动',
  guard: '护冠', chase: '追击', splash: '泼彩', gust: '疾风',
}

function text(id: string, value: string) {
  const item = byId(id)
  if (item.textContent !== value) item.textContent = value
}
function time(left: number) {
  return Math.floor(left / 60) + '∶' + String(left % 60).padStart(2, '0')
}

export function hud(play: ReturnType<typeof createSound>, say: (message: string) => void) {
  const result = byId<HTMLDialogElement>('result')
  const hearts = byId('hearts')
  const initial = { hp: 3, carried: 0, total: 0, wave: -1, saves: 0, round: -1, passes: 0, received: -1 }
  let last = { ...initial }
  let finish = 0
  let ended = false

  function reset() {
    result.close()
    delete document.body.dataset.finish
    finish = 0
    ended = false
    last = { ...initial }
  }

  function end(session: Session, now: number) {
    const { game, me, host } = session
    byId('again').hidden = me !== host
    byId('waiting').hidden = me === host
    if (!finish) {
      document.body.dataset.finish = game.phase
      play(game.phase === 'win' ? 'lamp' : 'miss')
      finish = now + (matchMedia('(prefers-reduced-motion: reduce)').matches ? 0 : game.phase === 'win' ? 2250 : 1200)
      text('countdown', game.phase === 'win' ? '灯塔亮了！' : '派对结束')
      byId('countdown').hidden = false
    }
    if (now < finish || ended) return
    ended = true
    byId('countdown').hidden = true
    byId('savedPhoto').hidden = true
    text('resultTitle', game.phase === 'win' ? '全员获救！' : game.time < LENGTH ? '全队都倒下了' : '星光还差一点')
    const summary = '点亮 ' + lightProgress(game).lit + ' / 6 盏灯 · '
    text('summary', summary + (game.phase === 'win' ? '灯塔为救援船照亮了路。'
      : game.time < LENGTH ? '下次靠近倒下的伙伴，按互动救起。' : '分头收集星星，带回北边的金圈。'))
    const results = byId('achievements')
    results.replaceChildren()
    const relay = game.players.some(p => p.passes)
    for (const p of game.players) {
      const row = document.createElement('li')
      const name = document.createElement('strong')
      name.textContent = p.name + (p.bot ? ' · 电脑' : p.id === me ? ' · 你' : '')
      name.title = name.textContent
      const value = document.createElement('span')
      value.textContent = '运星 ' + p.score + (relay ? ' 传星 ' + p.passes : '') + ' 救援 ' + p.saves
      row.append(name, value)
      results.append(row)
    }
    for (const d of document.querySelectorAll<HTMLDialogElement>('dialog[open]')) d.close()
    result.showModal()
    byId(me === host ? 'again' : 'return').focus()
  }
  result.oncancel = e => e.preventDefault()

  function draw(session: Session, now: number) {
    const { game, local: me, host, code } = session
    const waiting = game.phase === 'lobby'
    const finished = game.phase === 'win' || game.phase === 'lost'
    const count = game.players.filter(p => p.online).length
    byId('lobby').hidden = !waiting
    byId('invite').hidden = !code || finished
    byId('hud').hidden = waiting
    byId('inputArea').hidden = finished
    text('code', code)
    if (finished) return end(session, now)
    if (last.round !== game.round) {
      reset()
      last.round = game.round
      last.total = game.total
      if (game.phase === 'play') play('depart')
    }
    const w = weatherAt(game)
    const action = interaction(game, me, w)
    byId('use').classList.toggle('ready', action.kind !== 'none')
    text('useText', actions[action.kind])
    const cooldown = Math.max(0, Math.ceil(me.nextDash - game.time))
    byId('dash').classList.toggle('cooling', cooldown > 0)
    text('dashText', cooldown ? cooldown + 's' : '冲刺')
    if (waiting) {
      text('crewCount', count + ' / ' + LIMIT)
      byId('guest').hidden = host === me.id
      byId('start').hidden = host !== me.id
      return
    }

    const { lit, target } = lightProgress(game)
    text('score', game.total + ' / ' + target)
    text('timer', time(Math.max(0, Math.min(LENGTH, Math.ceil(LENGTH - game.time)))))
    const full = game.total >= target
    text('objective', !me.hp ? '倒下了，等伙伴救援' :
      action.kind === 'revive' ? '按互动救起' + action.friend.name :
      action.kind === 'pass' ? '传星给' + action.partner.name + (full ? '' : '　+1') :
      me.star && me.relay ? full ? '接力送进金圈可回血' : '接力送到金圈，额外 +1 星' :
      me.star === 2 ? '带齿轮回北边金圈修灯' :
      full ? '已亮 ' + lit + '/6 盏 · 继续运星可回血' :
      me.star && code && count > 1 ? '送到金圈，或传给前方队友' :
      me.star ? '拿到星星，带回北边金圈' : '碰星星，送到北边金圈')
    const beginning = game.time < 0
    byId('countdown').hidden = !beginning
    if (beginning) text('countdown', String(Math.ceil(-game.time)))
    hearts.setAttribute('aria-label', '剩余 ' + me.hp + ' 颗心')
    Array.from(hearts.children).forEach((el, i) => el.classList.toggle('empty', me.hp <= i))
    const seconds = (until: number) => Math.ceil(until - game.time) + ' 秒'
    text('condition', !me.hp ? '等待救援' : me.wet > .15 ? '快上岸 ' + seconds(game.time + WET_LIMIT - me.wet) :
      me.hook >= 0 ? '已抓稳' : me.shield > game.time ? '护盾 ' + seconds(me.shield) :
      me.boost > game.time ? '加速 ' + seconds(me.boost) : code ? '' : '单人练习')
    byId('condition').classList.toggle('alarm', me.wet > .15 || !me.hp)
    if (last.hp > me.hp) { play('miss'); say(me.hp === 0 ? '向伙伴发出求救吧' : '落水了，短暂护盾已开启') }
    if (last.passes < me.passes) { play('mail'); say('传星成功！') }
    if (me.relay && me.relay.at !== last.received) {
      say('接到了' + me.relay.from + '的' + (me.relay.value === 2 ? '齿轮' : '星星') + '！')
    }
    if (last.total < game.total) {
      play('star')
      if (last.total < game.goal && game.total >= game.goal) say('六盏灯全部点亮，等救援船靠岸！')
      else if (Math.floor(last.total * 6 / game.goal) < lit) say('第 ' + lit + ' 盏灯亮了！')
    } else if (last.carried < me.star) play('breeze')
    if (last.saves < me.saves) { play('mail'); say('伙伴重新站起来了！') }
    if (last.hp === 0 && me.hp > 0) say('伙伴救起了你！')
    const panel = byId('event')
    panel.hidden = w.event === 'calm'
    if (w.event !== 'calm') {
      const note = notices[w.event]
      const clear = w.age >= 26 || (w.event === 'night' && game.repaired > 0)
      const warning = !clear && w.age < 6
      panel.classList.toggle('warning', warning)
      text('wave', '第 ' + (w.wave + 1) + ' / 6 场')
      text('hazard', clear ? '平安过关' : note.name + (warning ? ' · ' + Math.ceil(6 - w.age) + ' 秒' : ''))
      text('avoid', clear ? '趁现在收集星星，送到灯塔' : note.tip)
      if (last.wave !== w.wave) play('turn')
    }
    last = { hp: me.hp, carried: me.star, total: game.total, wave: w.wave, saves: me.saves, round: game.round,
      passes: me.passes, received: me.relay?.at ?? -1 }
  }
  return { draw, reset }
}
