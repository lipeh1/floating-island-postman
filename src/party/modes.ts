import { duration, parties } from '../content/party'
import { modes, type Mode } from '../game/contests'
import { gamePath } from '../paths'
import { byId } from './controls'
import type { Session } from './session'

export function modePicker(select: (mode: Mode) => void) {
  const home = byId('homeModes')
  const list = byId('modeList')
  const dialog = byId<HTMLDialogElement>('modes')
  for (const mode of modes) {
    const info = parties[mode]
    for (const parent of [home, list]) {
      const button = document.createElement('button')
      button.dataset.mode = mode
      const icon = new Image()
      icon.alt = ''
      icon.src = gamePath('party/' + mode + '.svg')
      const label = document.createElement('strong')
      label.textContent = info.name
      button.append(icon, label)
      if (parent === list) {
        const sub = document.createElement('span')
        sub.textContent = duration(mode) + ' · ' + info.goal
        button.append(sub)
      }
      button.onclick = () => {
        dialog.close()
        select(mode)
      }
      parent.append(button)
    }
  }
  function highlight(parent: HTMLElement, mode: Mode) {
    for (const button of parent.querySelectorAll('button')) {
      button.setAttribute('aria-pressed', String(button.dataset.mode === mode))
    }
  }
  function display(mode: Mode) {
    highlight(home, mode)
    byId('duration').textContent = duration(mode)
    byId('goal').textContent = parties[mode].goal
  }
  function choose(mode: Mode) {
    highlight(list, mode)
    dialog.showModal()
    list.querySelector<HTMLButtonElement>('[aria-pressed=true]')?.focus()
  }
  return { display, choose }
}

export function manual(mode: Mode, session?: Session) {
  const info = parties[mode]
  byId('helpTitle').textContent = info.title
  byId('helpIntro').textContent = info.intro
  byId('helpRule').textContent = info.rule
  byId('helpSkill').textContent = info.skill
  byId('helpRelay').hidden = mode !== 'rescue'
  const intro = mode === 'rescue' ? '电脑伙伴会帮忙，至少三颗星要自己送。' : '练习中有三名电脑对手。'
  byId('manualNote').textContent = !session ? '点房间码邀请朋友。' + intro
    : session.code ? '联机时计时会继续。点房间码即可邀请朋友。' : '练习已暂停。' + intro
}
