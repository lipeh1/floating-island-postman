import { animals, emotes, type Animal } from './archipelago.js'
import { modes, type Mode } from './contests.js'
import type { Input, World } from './party.js'

export const alphabet = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'
export const codePattern = /^[A-HJ-NP-Z2-9]{6}$/
export type Enter = { type: 'enter', room: string, name: string, animal: Animal, avatar?: Animal, mode?: Mode, token?: string }
export type Command = Enter | { type: 'input', input: Input } | { type: 'start' | 'leave' } | { type: 'mode', mode: Mode }
export type Packet =
  | { type: 'welcome', id: number, room: string, token: string }
  | { type: 'state', host: number, game: World }
  | { type: 'error', reason: 'missing' | 'full' | 'invalid' | 'busy' | 'expired' }

export function cleanName(name: string) {
  return Array.from(name.normalize('NFC').replace(/[^\p{L}\p{N}_-]/gu, '')).slice(0, 8).join('')
}

// 两个站点分批上线。旧版只识别 animal，新版另传 avatar 表示支持完整角色表。
export function classicAnimal(animal: Animal) {
  if (animal === 'rilakkuma') return 'cat'
  if (animal === 'kiiroitori') return 'chick'
  return animal
}

export function readCommand(source: string): Command | null {
  try {
    const msg = JSON.parse(source)
    if (!msg || typeof msg !== 'object') return null
    if (msg.type === 'enter') {
      if (typeof msg.name !== 'string' || typeof msg.room !== 'string' || !animals.includes(msg.animal)
        || (msg.avatar !== undefined && (!animals.includes(msg.avatar) || classicAnimal(msg.avatar) !== msg.animal))
        || (msg.room && !codePattern.test(msg.room)) || (msg.mode !== undefined && !modes.includes(msg.mode))
        || (msg.token !== undefined && (!msg.room || typeof msg.token !== 'string' || !msg.token))) return null
      return { type: 'enter', room: msg.room, name: cleanName(msg.name),
        animal: msg.animal, avatar: msg.avatar, mode: msg.mode, token: msg.token }
    }
    if (msg.type === 'mode' && modes.includes(msg.mode)) return { type: 'mode', mode: msg.mode }
    if (msg.type === 'start' || msg.type === 'leave') return { type: msg.type }
    if (msg.type === 'input') {
      const i = msg.input
      if (!i || !Number.isFinite(i.x) || !Number.isFinite(i.z) || Math.abs(i.x) > 1 || Math.abs(i.z) > 1) return null
      return { type: 'input', input: {
        x: i.x, z: i.z, jump: i.jump === true, use: i.use === true, dash: i.dash === true,
        emote: emotes.includes(i.emote) ? i.emote : undefined,
      } }
    }
  } catch { /* 非法报文不会进入游戏状态。 */ }
  return null
}
