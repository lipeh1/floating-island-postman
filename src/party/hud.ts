import { duration, inkColors, mark, notices, parties } from '../content/party'
import { LENGTH, LIMIT, STEP, weatherAt } from '../game/archipelago'
import { crownSeconds, gateCount, highGate, laps, roundSeconds, standings, type Mode } from '../game/contests'
import { interaction, lightProgress, resultFor, WET_LIMIT } from '../game/party'
import { gamePath } from '../paths'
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

function icon(id: string, mode: Mode) {
  const img = byId<HTMLImageElement>(id)
  if (img.dataset.mode === mode) return
  img.dataset.mode = mode
  img.src = gamePath('party/' + mode + '.svg')
}

function contestResults(session: Session) {
  const { game, local } = session
  const results = byId('achievements')
  const rows = game.contest.results
  const mine = resultFor(rows, local)
  const tied = rows.filter(p => p.rank === 1).length > 1
  const title = !mine ? '本局结束' : mine.rank === 1 ? (tied ? '并列第一！' : '你赢了！') : '第 ' + mine.rank + ' 名'
  text('resultTitle', title)
  text('summary', parties[game.mode].name + ' · ' + (tied ? '并列冠军' : (rows[0]?.name ?? '伙伴') + '夺冠'))
  results.replaceChildren()
  for (const p of rows) {
    const row = document.createElement('li')
    if (p === mine) row.classList.add('mine')
    const name = document.createElement('strong')
    name.textContent = p.rank + '　' + p.name + (p.bot ? ' · 电脑' : p === mine ? ' · 你' : '')
    const score = document.createElement('span')
    score.textContent = mark(game.mode, p.score, true)
    row.append(name, score)
    results.append(row)
  }
}

export function hud(play: ReturnType<typeof createSound>, say: (message: string) => void) {
  const result = byId<HTMLDialogElement>('result')
  const hearts = byId('hearts')
  const initial = { hp: 3, carried: 0, total: 0, wave: -1, saves: 0, round: -1, passes: 0, received: -1,
    owner: 0, score: 0, skill: -4, flash: -4 }
  let last = { ...initial }
  let finish = 0
  let ended = false

  function reset() {
    result.close()
    byId<HTMLDialogElement>('modes').close()
    delete document.body.dataset.finish
    finish = 0
    ended = false
    last = { ...initial }
  }

  function end(session: Session, now: number) {
    const { game, me, host } = session
    const contest = game.mode !== 'rescue'
    byId('again').hidden = me !== host
    byId('another').hidden = me !== host
    byId('waiting').hidden = me === host
    if (!finish) {
      document.body.dataset.finish = contest ? 'contest' : game.phase
      const won = contest ? resultFor(game.contest.results, session.local)?.rank === 1
        : game.phase === 'win' && !!resultFor(game.rescueResults, session.local)
      byId('savePhoto').hidden = contest || !won
      play(won ? 'lamp' : 'miss')
      finish = now + (matchMedia('(prefers-reduced-motion: reduce)').matches ? 0 : contest ? 850 : won ? 2250 : 1200)
      text('countdown', won ? (contest ? '第一名！' : '灯塔亮了！') : '本局结束')
      byId('countdown').hidden = false
    }
    if (now < finish || ended) return
    ended = true
    byId('countdown').hidden = true
    byId('savedPhoto').hidden = true
    if (contest) contestResults(session)
    else rescueResults(session)
    for (const d of document.querySelectorAll<HTMLDialogElement>('dialog[open]')) d.close()
    result.showModal()
    byId(me === host ? 'again' : 'return').focus()
  }

  function rescueResults({ game, local }: Session) {
    const rows = game.rescueResults
    const mine = resultFor(rows, local)
    text('resultTitle', !mine ? '本局结束' : game.phase === 'win' ? '全员获救！' : game.time < LENGTH ? '全队都倒下了' : '星光还差一点')
    const summary = '点亮 ' + lightProgress(game).lit + ' / 6 盏灯 · '
    text('summary', summary + (game.phase === 'win' ? '灯塔为救援船照亮了路。'
      : game.time < LENGTH ? '下次靠近倒下的伙伴，按互动救起。' : '分头收集星星，带回北边的金圈。'))
    const results = byId('achievements')
    results.replaceChildren()
    const relay = rows.some(p => p.passes)
    for (const p of rows) {
      const row = document.createElement('li')
      const name = document.createElement('strong')
      name.textContent = p.name + (p.bot ? ' · 电脑' : p === mine ? ' · 你' : '')
      name.title = name.textContent
      const value = document.createElement('span')
      value.textContent = '运星 ' + p.score + (relay ? ' 传星 ' + p.passes : '') + ' 救援 ' + p.saves
      row.append(name, value)
      results.append(row)
    }
  }
  result.oncancel = e => e.preventDefault()

  function showContest({ game, local: me }: Session) {
    const mode = game.mode
    const rows = standings(game)
    const lead = rows[0]
    const rank = rows.find(row => row.id === me.id)?.rank
    const seconds = Math.max(0, Math.ceil(roundSeconds[mode] - Math.max(0, game.time)))
    text('timer', time(seconds))
    byId('event').hidden = false
    byId('event').classList.toggle('warning', seconds <= 10)
    text('wave', parties[mode].name)
    text('hazard', rank ? '第 ' + rank + ' / ' + rows.length + ' 名' : '等待加入')
    text('avoid', lead ? (lead.id === me.id ? '你在领先' : lead.name + ' · ' + mark(mode, lead.score)) : '')
    const guarded = me.shield > game.time
    const boosted = me.boost > game.time
    let condition = guarded ? '护盾' : boosted ? '加速中' : ''
    if (mode === 'crown') {
      const owner = game.players.find(p => p.id === game.contest.owner)
      const holding = owner?.id === me.id
      text('score', Math.floor(me.score * STEP) + '/' + crownSeconds + '秒')
      text('objective', !owner ? '去岛中央拿皇冠' : holding ? '守住皇冠，踩箭头加速' :
        owner.shield > game.time ? '白圈消失后再冲刺' : '冲刺撞向' + owner.name + '抢冠')
      if (last.owner !== game.contest.owner) {
        play(holding ? 'star' : 'turn')
        if (holding) say('抢到了！守住皇冠')
        else if (!owner) say('皇冠回到了岛中央')
        else if (last.owner === me.id) say('皇冠被' + owner.name + '抢走了')
      }
      if (guarded) condition = '护盾 ' + Math.ceil(me.shield - game.time) + ' 秒'
    } else if (mode === 'paint') {
      const tiles = game.contest.tiles.filter(id => id === me.id).length
      text('score', mark(mode, me.score))
      text('objective', me.nextSkill <= game.time ? '踩地染色，泼彩抢周围' : '每秒加 ' + tiles + ' 分，去抢地盘')
      condition = '已占 ' + tiles + ' 格'
      byId('condition').style.setProperty('--my-ink', inkColors[me.id - 1]!)
      if (last.skill < me.nextSkill) { play('mail'); say('泼彩！已占 ' + tiles + ' 格') }
    } else {
      text('score', me.score + '/' + gateCount + '环')
      text('objective', highGate(me.score) ? '蓝环，跳起来穿过！' : '顺着虚线穿过金环')
      condition = '第 ' + (1 + Math.floor(me.score * laps / gateCount)) + ' / ' + laps + ' 圈'
      if (last.score < me.score) play('star')
    }
    if (me.flash > last.flash) { play('miss'); say(mode === 'race' ? '落水了，从上一环继续' : '落水了，回到岛中央') }
    byId('condition').classList.remove('alarm')
    text('condition', condition)
    last.owner = game.contest.owner
    last.score = me.score
    last.skill = me.nextSkill
    last.flash = me.flash
  }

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
    if (last.round !== game.round || finish) {
      reset()
      last.round = game.round
      last.total = game.total
      if (game.phase === 'play') play('depart')
    }
    const contest = game.mode !== 'rescue'
    if (document.body.dataset.mode !== game.mode) document.body.dataset.mode = game.mode
    const w = weatherAt(game)
    const action = interaction(game, me, w)
    const until = action.kind === 'guard' ? Math.max(me.nextSkill, me.shield) : me.nextSkill
    const delay = contest ? Math.max(0, Math.ceil(until - game.time)) : 0
    byId('use').classList.toggle('ready', !delay && action.kind !== 'none')
    byId('use').classList.toggle('cooling', !!delay)
    text('useText', delay ? delay + 's' : actions[action.kind])
    const cooldown = Math.max(0, Math.ceil(me.nextDash - game.time))
    byId('dash').classList.toggle('cooling', cooldown > 0)
    text('dashText', cooldown ? cooldown + 's' : '冲刺')
    if (waiting) {
      text('crewCount', count + ' / ' + LIMIT)
      text('roomGoal', duration(game.mode) + ' · ' + parties[game.mode].goal)
      text('roomName', parties[game.mode].name)
      icon('roomIcon', game.mode)
      byId<HTMLButtonElement>('roomMode').disabled = host !== me.id
      byId('switchMode').hidden = host !== me.id
      byId('guest').hidden = host === me.id
      byId('start').hidden = host !== me.id
      return
    }

    hearts.hidden = contest
    byId('scoreStar').toggleAttribute('hidden', contest)
    byId('scoreIcon').hidden = !contest
    if (contest) icon('scoreIcon', game.mode)
    const beginning = game.time < 0
    byId('countdown').hidden = !beginning
    if (beginning) text('countdown', String(Math.ceil(-game.time)))
    if (contest) return showContest(session)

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
    last = { ...initial, hp: me.hp, carried: me.star, total: game.total, wave: w.wave, saves: me.saves, round: game.round,
      passes: me.passes, received: me.relay?.at ?? -1 }
  }
  return { draw, reset }
}
