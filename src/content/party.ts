import type { Animal, Emote, EventName } from '../game/archipelago'

export const partyModel = '/models/party.glb'
export const companions: Record<Animal, { label: string, name: string }> = {
  penguin: { label: '船长企鹅', name: '小海盐' },
  bunny: { label: '花耳兔', name: '桃桃' },
  chick: { label: '豆芽鸡', name: '芽芽' },
  cat: { label: '围巾橘猫', name: '橘子' },
}

export const notices: Record<EventName, { name: string, tip: string }> = {
  twister: { name: '龙卷风', tip: '靠近红色绳桩抓紧，或逆风跑' },
  cracks: { name: '浮岛碎裂', tip: '离开红色地块，跳过裂缝' },
  tide: { name: '潮水上涨', tip: '搬箱垫脚，或跳上青色高地' },
  night: { name: '突然停电', tip: '把发光齿轮带到灯塔，恢复照明' },
  supply: { name: '神秘空投', tip: '接住补给，获得护盾、加速或金星' },
  whale: { name: '云鲸靠岸', tip: '从最右侧跳上鲸背，去摘三倍金星' },
}

export const reactions: Record<Emote, string> = {
  heart: '爱心', laugh: '开心', help: '求救', wave: '挥手',
}

export const crewColors = ['#fdda4f', '#76f5da', '#ff95ac', '#b8bcff', '#ffb376', '#bfea7b', '#9be4ff', '#ffb4ed']
