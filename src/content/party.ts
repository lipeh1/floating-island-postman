import { STEP, type Animal, type Emote, type EventName } from '../game/archipelago'
import { gateCount, roundSeconds, type Mode } from '../game/contests'

export const partyModel = '/models/party.glb'
export const guestModels = {
  rilakkuma: '/models/rilakkuma.glb',
  kiiroitori: '/models/kiiroitori.glb',
} as const
export const companions: Record<Animal, { label: string, name: string, partner?: Animal }> = {
  penguin: { label: '船长企鹅', name: '小海盐' },
  bunny: { label: '花耳兔', name: '桃桃' },
  chick: { label: '豆芽鸡', name: '芽芽' },
  cat: { label: '围巾橘猫', name: '橘子' },
  rilakkuma: { label: '轻松熊', name: '松饼', partner: 'kiiroitori' },
  kiiroitori: { label: '鼻孔鸡', name: '啾啾', partner: 'rilakkuma' },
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

export const inkColors = ['#ffbc0e', '#00afa6', '#ff5279', '#9063ee', '#ff7b2d', '#6dc930', '#167fef', '#f465d9']
export const parties = {
  rescue: {
    name: '灯塔救援', goal: '合力运星，点亮六盏灯', title: '一起守住灯塔',
    intro: '碰到星星就能带走，走进北边灯塔的金圈自动交付。每 30 秒开启一盏新灯，漏掉的星星可以补送，额外运星能回血。',
    rule: '点亮六盏灯，守到救援船靠岸。落水会掉一颗心。靠近倒地伙伴，按互动救起。全队倒下就会失败。',
    skill: 'E 搬放木箱、抓住绳桩或救队友。',
  },
  crown: {
    name: '皇冠追逐', goal: '累计持冠 30 秒', title: '谁是岛上的王？',
    intro: '冲向岛中央捡皇冠。被人抢先了？对准戴皇冠的玩家冲刺，撞到就能抢走。对方脚下有白色光圈时，先等护盾消失。',
    rule: '戴着皇冠会跑慢，踩青色箭头能加速。落水会把皇冠送回中央。累计戴满 30 秒就赢，时间到时持冠最久的人获胜。',
    skill: 'E 或点右下角手掌。追赶时加速，持冠时开启短暂护盾。两招共用 8 秒冷却。',
  },
  paint: {
    name: '彩岛争夺', goal: '踩地染色，按地盘得分', title: '把浮岛涂成你的颜色',
    intro: '脚踩地块就能把它染成你的颜色，踩过别人的地盘也能抢回来。看自己名字旁的色块，找准要守的地盘。',
    rule: '每秒结算一次，每占一格加一分。结束时总分最高的人获胜。落水会回到岛中央。',
    skill: 'E 或点「泼彩」给脚下和相邻六格泼色，10 秒后可再次使用。跑到对手的地盘中心再放！',
  },
  race: {
    name: '云环竞速', goal: '穿环跑两圈，蓝环要跳', title: '穿过十六道云环',
    intro: '沿虚线奔向带翅膀的云环。金环直接穿过，蓝色高环要跳起来。每过一环就能短暂加速，落水会从上一环继续。',
    rule: '按顺序跑完两圈，先过 16 环的人获胜。时间到时比较过环数。',
    skill: 'E 或点「疾风」加速跑，8 秒后可以再用。留到直路上，冲刺还能撞开前方对手。',
  },
}

export function duration(mode: Mode) {
  const s = roundSeconds[mode]
  return s % 60 ? s + ' 秒' : s / 60 + ' 分钟'
}

export function mark(mode: Mode, score: number, exact = false) {
  if (mode === 'crown') return (score * STEP).toFixed(exact ? 2 : 1) + ' 秒'
  if (mode === 'race') return score + ' / ' + gateCount + ' 环'
  return score + ' 分'
}
