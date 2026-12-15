export interface Mailbox {
  id: string
  node: string
  name: string
  clue: string
}

export interface Letter {
  id: string
  address: string
  recipient: string
  body: string
  sender: string
  reply?: string
  afterword?: string
  mailboxId: string
  stamp: { id: string; name: string; image: string }
}

export const boxes: readonly Mailbox[] = [
  { id: 'tide', node: 'BoxTide', name: '海浪邮箱', clue: '左边蓝色邮箱上的两道海浪' },
  { id: 'star', node: 'BoxStar', name: '星星邮箱', clue: '右边红色邮箱上的五角星' },
]

const files = import.meta.glob<Letter>('./letters/*.json', { eager: true, import: 'default' })
export const letters = Object.values(files)
export const modelPath = '/models/island.glb'
export const envelopePath = '/envelope.svg'

function checkId(id: unknown, kind: string, field: string, seen?: Set<string>): asserts id is string {
  // 正则会隐式转换 undefined、布尔值和数组，必须先验证 JSON 的实际类型。
  if (typeof id !== 'string' || !/^[a-z][a-z0-9-]*$/.test(id) || seen?.has(id)) {
    throw new Error(kind + ' ID 无效或重复 · ' + field)
  }
  seen?.add(id)
}

function record(value: unknown): value is Record<string, unknown> {
  return value !== null && typeof value === 'object' && !Array.isArray(value)
}

export function validateMail(mail: readonly unknown[], destinations: readonly Mailbox[]): asserts mail is readonly Letter[] {
  const targets = new Set<string>()
  const ids = new Set<string>()
  const stamps = new Set<string>()
  const paths = mail === letters ? Object.keys(files) : []
  destinations.forEach((box, i) => checkId(box.id, '邮箱', 'boxes[' + i + '].id', targets))
  for (const [i, letter] of mail.entries()) {
    const source = paths[i] ?? '第 ' + (i + 1) + ' 封信'
    if (!record(letter)) throw new Error('信件结构无效 · ' + source)
    checkId(letter.id, '信件', source + ' id', ids)
    checkId(letter.mailboxId, '邮箱', source + ' mailboxId')
    if (!targets.has(letter.mailboxId)) throw new Error('找不到目标邮箱 ' + letter.mailboxId + ' · ' + source)
    const stamp = letter.stamp
    if (!record(stamp)) throw new Error('邮戳结构无效 · ' + source + ' stamp')
    checkId(stamp.id, '邮戳', source + ' stamp.id', stamps)
    if (typeof stamp.image !== 'string' || !/^\/stamps\/[a-z0-9-]+\.svg$/.test(stamp.image)) {
      throw new Error('邮戳资源路径无效 · ' + source + ' stamp.image')
    }
    for (const field of ['address', 'recipient', 'body', 'sender', 'stamp.name', 'reply', 'afterword']) {
      const text = field === 'stamp.name' ? stamp.name : letter[field]
      if (text === undefined && (field === 'reply' || field === 'afterword')) continue
      if (typeof text !== 'string' || !text.trim()) throw new Error('信件内容缺失 · ' + source + ' ' + field)
    }
  }
}

export function selectLetter(id: string | null) {
  validateMail(letters, boxes)
  const chosen = letters.find(l => l.id === (id || 'first-light'))
  if (!chosen) throw new Error('找不到这封信')
  return chosen
}
