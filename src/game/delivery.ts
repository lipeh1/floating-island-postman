import type { Letter, Mailbox } from '../content/mail'

export type Phase = 'reading' | 'flying' | 'choosing' | 'delivered'

export class Delivery {
  private current: Phase = 'reading'
  private collected = false
  readonly target: Mailbox

  constructor(readonly letter: Letter, destinations: readonly Mailbox[], collected = false) {
    this.collected = collected
    const target = destinations.find(box => box.id === letter.mailboxId)
    if (!target) throw new Error('找不到目标邮箱 ' + letter.mailboxId)
    this.target = target
  }

  get phase() {
    return this.current
  }

  get stamp() {
    return this.collected ? this.letter.stamp : null
  }

  depart() {
    if (this.current === 'reading') this.current = 'flying'
  }

  arrive() {
    if (this.current === 'flying') this.current = 'choosing'
  }

  deliver(mailboxId: string) {
    if (this.current !== 'choosing') return { type: 'ignored' } as const
    if (mailboxId !== this.target.id) {
      return { type: 'retry', hint: '信还在你手里。找找' + this.target.clue + '。' } as const
    }
    // 先锁定本次投递。动画、焦点切换和领奖都在状态更新之后执行。
    this.current = 'delivered'
    if (this.collected) return { type: 'replay' } as const
    this.collected = true
    return { type: 'awarded', stamp: this.letter.stamp } as const
  }

  reread() {
    if (this.current === 'delivered') this.current = 'reading'
  }
}
