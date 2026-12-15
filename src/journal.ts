import { views, type View } from './content/views'
import { gamePath } from './paths'
import { frameAngle, type Album } from './game/album'

interface Hooks {
  album: () => Album
  refresh: () => void
  print: (page: View, angle: number) => HTMLCanvasElement
  play: (sound: 'turn' | 'shutter') => void
}

export function createJournal(hooks: Hooks) {
  const get = (id: string) => document.getElementById(id)!
  let current: View = views[0]
  let angle = 0
  let collecting = false
  let exporting = false
  const book = get('album')
  const response = get('afterword') as HTMLDialogElement
  const hasLetter = () => Boolean(get('epilogue').textContent)
  get('bonus').addEventListener('click', () => {
    if (hooks.album().hasStamp && hooks.album().complete && hasLetter()) {
      hooks.play('turn')
      response.showModal()
    }
  })
  get('fold').addEventListener('click', () => response.close())
  const tabs = views.map(view => {
    const button = document.createElement('button')
    button.innerHTML = '<img alt="" /><span></span><i></i>'
    button.querySelector('img')!.src = gamePath(view.image)
    button.querySelector('span')!.textContent = view.name
    get('pages').append(button)
    button.addEventListener('click', () => {
      select(view)
      hooks.play('turn')
    })
    return button
  })

  function aim(next: number) {
    angle = frameAngle(next)
    book.style.setProperty('--aim', (50 + angle * 47) + '%')
    book.classList.toggle('aligned', angle === 0)
    if (collecting) {
      get('note').textContent = angle === 0 ? '对准了！按下快门收进手册。'
        : '向' + (angle > 0 ? '左' : '右') + '拖动或按方向键，让星标对齐中线'
    }
  }

  function select(view: View) {
    current = view
    const album = hooks.album()
    collecting = album.hasStamp && !album.has(view.id)
    book.classList.toggle('unsealed', album.hasStamp)
    get('total').textContent = album.count + ' / ' + views.length
    get('bonus').hidden = !album.hasStamp || !album.complete || !hasLetter()
    get('bookStamp').hidden = !album.hasStamp
    get('record').querySelector('span')!.textContent = album.hasStamp
      ? (album.complete ? '三景集齐 · 星雨已点亮' : hasLetter() ? '集齐三景，拆开回信' : '星落岛 · 已盖章')
      : (hasLetter() ? '送达后可补拍，集齐三景有回信' : '送达后可补拍沿途的风景')
    get('dial').hidden = !collecting
    get('save').hidden = !album.hasStamp || collecting
    for (const [i, item] of views.entries()) {
      const tab = tabs[i]!
      const taken = album.has(item.id)
      tab.setAttribute('aria-pressed', String(item === view))
      const label = taken ? '已收藏' : album.hasStamp ? '待取景' : '待收集'
      tab.setAttribute('aria-label', item.name + '，' + label)
      tab.classList.toggle('taken', taken)
      tab.querySelector('i')!.textContent = taken ? '✓' : '◇'
    }
    get('place').textContent = view.name
    get('note').textContent = album.hasStamp ? view.note : '飞行中穿过第' + ['一', '二', '三'][views.indexOf(view)] + '段光环，收集这张明信片'
    aim(collecting ? (view === views[1] ? .6 : -.6) : album.angle(view.id))
    hooks.refresh()
  }

  function turn(next: number) {
    if (!hooks.album().hasStamp) return
    aim(collecting ? next : Math.max(-.56, Math.min(.56, next)))
  }

  function step(delta: number) {
    turn(angle + delta * .2)
    hooks.refresh()
  }

  function shoot() {
    if (!collecting) return
    if (angle !== 0) {
      get('note').textContent = '还差一点，再往' + (angle > 0 ? '左' : '右') + '转动镜头。'
      return
    }
    hooks.album().collect(current.id, angle)
    hooks.play('shutter')
    select(current)
    get('note').textContent = hooks.album().complete && hasLetter()
      ? '三景已齐！手册里多了一封回信。' : '已收进手册 · ' + current.note
    get('save').focus({ preventScroll: true })
    if (!matchMedia('(prefers-reduced-motion: reduce)').matches) {
      book.animate([{ backgroundColor: '#fff6dbad' }, { backgroundColor: 'transparent' }], 410)
    }
  }

  get('left').addEventListener('click', () => step(-1))
  get('right').addEventListener('click', () => step(1))
  get('shoot').addEventListener('click', shoot)
  get('save').addEventListener('click', () => {
    if (exporting || !hooks.album().hasStamp || !hooks.album().has(current.id)) return
    const page = current
    const savedAngle = angle
    exporting = true
    hooks.play('shutter')
    const failed = () => {
      exporting = false
      get('note').textContent = '图片没能生成，请重试。'
    }
    try {
      hooks.print(page, savedAngle).toBlob(blob => {
        if (!blob) return failed()
        const anchor = document.createElement('a')
        const url = URL.createObjectURL(blob)
        anchor.href = url
        anchor.download = '浮岛邮差-' + page.name + '.png'
        anchor.click()
        hooks.album().remember(page.id, savedAngle)
        window.setTimeout(() => URL.revokeObjectURL(url), 30000)
        exporting = false
        if (page === current) get('note').textContent = '明信片已生成，可在浏览器下载中查看。'
      }, 'image/png')
    } catch { failed() }
  })
  return {
    sync() {
      // 其他页面收集另一张卡时，保留正在对齐的镜头。
      const before = angle
      const aiming = collecting
      select(current)
      if (aiming && collecting) aim(before)
    },
    open() {
      const first = views.find(v => !hooks.album().has(v.id)) ?? views[0]
      select(first)
      tabs[views.indexOf(first)]!.focus({ preventScroll: true })
    },
    key(event: KeyboardEvent) {
      if (['ArrowLeft','ArrowRight'].includes(event.key)) {
        event.preventDefault()
        const direction = event.key === 'ArrowLeft' ? -1 : 1
        if (collecting || event.target === get('save')) step(direction)
        else {
          select(views[(views.indexOf(current) + direction + views.length) % views.length]!)
          tabs[views.indexOf(current)]!.focus({ preventScroll: true })
        }
      } else if (event.key === ' ' && collecting && event.target !== get('sound')) {
        event.preventDefault()
        if (!event.repeat) shoot()
      }
    },
    turn,
    angle: () => angle,
    page: () => current,
  }
}
