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

export const letters = Object.values(
  import.meta.glob<Letter>('./letters/*.json', { eager: true, import: 'default' }),
)
export const modelPath = '/models/island.glb'
export const envelopePath = '/envelope.svg'

function distinct(ids: string[], kind: string) {
  if (ids.some(id => !/^[a-z][a-z0-9-]*$/.test(id)) || new Set(ids).size !== ids.length) {
    throw new Error(kind + ' ID 无效或重复')
  }
}

export function validateMail(mail: readonly Letter[], destinations: readonly Mailbox[]) {
  distinct(destinations.map(box => box.id), '邮箱')
  distinct(mail.map(letter => letter.id), '信件')
  distinct(mail.map(letter => letter.stamp.id), '邮戳')
  for (const letter of mail) {
    if (!destinations.some(box => box.id === letter.mailboxId)) {
      throw new Error('找不到目标邮箱 ' + letter.mailboxId)
    }
    if (!/^\/stamps\/[a-z0-9-]+\.svg$/.test(letter.stamp.image)) {
      throw new Error('邮戳资源路径无效')
    }
    const fields = [letter.address, letter.recipient, letter.body, letter.sender, letter.stamp.name]
    if (letter.reply !== undefined) fields.push(letter.reply)
    if (letter.afterword !== undefined) fields.push(letter.afterword)
    for (const text of fields) {
      if (typeof text !== 'string' || !text.trim()) throw new Error('信件内容缺失')
    }
  }
}

export function selectLetter(id: string | null) {
  validateMail(letters, boxes)
  const chosen = letters.find(l => l.id === (id || 'first-light'))
  if (!chosen) throw new Error('找不到这封信')
  return chosen
}
