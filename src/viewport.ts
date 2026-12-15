import './landscape.css'

export const turned = matchMedia('(pointer: coarse) and (orientation: portrait)')
export const viewport = { width: 0, height: 0 }

function resize() {
  document.body.toggleAttribute('data-turned', turned.matches)
  viewport.width = document.body.clientWidth
  viewport.height = document.body.clientHeight
}
resize()
turned.addEventListener('change', resize)
new ResizeObserver(resize).observe(document.body)

// 横向画布顺时针转了 90°，所有点选、拖曳和摇杆都使用逆变换。
export function localPoint(x: number, y: number) {
  return turned.matches ? { x: y, y: viewport.height - x } : { x, y }
}

export function fullscreen(button: HTMLButtonElement) {
  if (!document.fullscreenEnabled || !matchMedia('(pointer: coarse)').matches) return
  button.hidden = false
  const orientation = screen.orientation as ScreenOrientation & { lock?(mode: 'landscape'): Promise<void> }
  let locked = false
  document.addEventListener('fullscreenchange', () => {
    if (!document.fullscreenElement && locked) {
      orientation.unlock()
      locked = false
    }
    button.setAttribute('aria-label', document.fullscreenElement ? '退出全屏' : '横屏全屏')
  })
  button.onclick = async () => {
    try {
      if (document.fullscreenElement) await document.exitFullscreen()
      else {
        await document.documentElement.requestFullscreen({ navigationUI: 'hide' })
        if (orientation?.lock) {
          await orientation.lock('landscape')
          locked = true
        }
      }
    } catch {
      // 内置浏览器可能只支持全屏，方向锁不可用时继续沿用横向布局。
      button.hidden = !document.fullscreenElement
    }
  }
}
