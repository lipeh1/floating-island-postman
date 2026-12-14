// 远景只在尺寸变化时重绘。纸边的阴影、星空和纤维使用同一组固定随机数。
function randomGenerator() {
  let seed = 3957
  return () => {
    seed = Math.imul(seed, 1664525) + 1013904223
    return (seed >>> 0) / 4294967296
  }
}

export function grain() {
  const tile = document.createElement('canvas')
  tile.width = tile.height = 180
  const ctx = tile.getContext('2d')!
  const dots = ctx.createImageData(180, 180)
  const random = randomGenerator()
  for (let i = 0; i < dots.data.length; i += 4) {
    dots.data[i] = dots.data[i + 1] = dots.data[i + 2] = random() * 255
    dots.data[i + 3] = 255
  }
  ctx.putImageData(dots, 0, 0)
  return tile.toDataURL()
}

function haze(c: CanvasRenderingContext2D, x: number, y: number, r: number, color: string) {
  const g = c.createRadialGradient(x, y, 0, x, y, r)
  g.addColorStop(0, color)
  g.addColorStop(1, color.substring(0, 7) + '00')
  c.fillStyle = g
  c.fillRect(x - r, y - r, r * 2, r * 2)
}

function cloud(c: CanvasRenderingContext2D, x: number, y: number, size: number, colors: string[], flip: boolean) {
  c.save()
  c.translate(x, y)
  c.scale(flip ? -size : size, size)
  const shape = new Path2D('M0 0 Q3 -12 22 -13 C21 -25 35 -33 48 -27 C58 -74 120 -70 132 -30 C148 -36 164 -22 164 -14 Q189 -16 200 0 Q178 6 126 4 Q75 11 0 0Z')
  const g = c.createLinearGradient(0, -58, 0, 12)
  colors.forEach((color, i) => g.addColorStop(i / (colors.length - 1), color))
  c.fillStyle = g
  c.shadowColor = '#19255448'
  c.shadowBlur = Math.min(24, 10 * size)
  c.shadowOffsetY = 4 * size
  c.fill(shape)
  c.shadowColor = 'transparent'
  c.strokeStyle = '#ffeddd68'
  c.lineWidth = 0.8
  c.stroke(new Path2D('M1 -2 Q4 -12 22 -13 C21 -25 35 -33 48 -27 C58 -74 120 -70 132 -30 C148 -36 164 -22 164 -14 Q189 -16 199 -1'))
  c.restore()
}

function moon(c: CanvasRenderingContext2D, x: number, y: number, r: number) {
  haze(c, x, y, r * 4.6, '#ffeab535')
  haze(c, x, y, r * 1.7, '#fff6b540')
  c.save()
  c.translate(x, y)
  c.scale(r, r)
  c.rotate(-.47)
  c.fillStyle = '#ffebae'
  c.shadowColor = '#ffd28577'
  c.shadowBlur = 15
  c.fill(new Path2D('M.38 -.925A1 1 0 1 0 .38 .925A.961 .961 0 0 1 .38 -.925'))
  c.restore()
}

export function paintSky(canvas: HTMLCanvasElement, width: number, height: number) {
  const random = randomGenerator()
  const pixelRatio = Math.min(2, devicePixelRatio)
  canvas.width = width * pixelRatio
  canvas.height = height * pixelRatio
  const c = canvas.getContext('2d')!
  const w = width / height * 900
  c.scale(canvas.height / 900, canvas.height / 900)
  const night = c.createLinearGradient(0, 0, 0, 900)
  for (const [y, color] of [
    [0, '#102249'], [.23, '#24497b'], [.48, '#528bb4'], [.63, '#9aa9ce'],
    [.743, '#efa894'], [.84, '#697aaa'], [1, '#1f3f72'],
  ] as const) night.addColorStop(y, color)
  c.fillStyle = night
  c.fillRect(0, 0, w, 900)
  haze(c, w * .61, 372, 490, '#79cbdd4d')
  haze(c, w * .23, 557, 500, '#5b5ba54a')
  for (let i = 0; i < w / 4; i++) {
    const x = random() * w
    const y = random() * 650
    const r = random() ** 4 * 1.6 + .38
    c.fillStyle = random() > .28 ? '#fffae8' : '#b7edff'
    c.globalAlpha = (.39 + random() * .61) * (1 - y / 770)
    c.beginPath()
    if (i % 15 === 0) {
      const s = r * 2.6 + 2.6
      c.moveTo(x, y - s)
      for (const k of [1, -1]) {
        c.quadraticCurveTo(x, y, x + k * s * .75, y)
        c.quadraticCurveTo(x, y, x, y + k * s)
      }
      haze(c, x, y, s * 2.6, '#fee49555')
      c.fillStyle = '#ffe5a2'
    } else c.arc(x, y, r, 0, Math.PI * 2)
    c.fill()
  }
  c.globalAlpha = 1
  const tall = w < 820
  moon(c, w * (tall ? .841 : .876), tall ? 94 : 138, tall ? 23 : 39)
  const far = ['#ffe3de', '#b2b4d5', '#8599c8']
  const mid = ['#b0bce0', '#6987bc', '#465b93']
  const close = ['#6c8eba', '#394f87', '#233c6c']
  for (const [x, y, scale] of [[.02, 336, .91], [.42, 404, .49], [.93, 339, .86], [.51, 221, .37], [.84, 451, .49]] as const) {
    c.globalAlpha = .51
    const s = scale * Math.min(1.32, w / 1130)
    cloud(c, w * x - s * 95, y, s, mid, false)
  }
  c.globalAlpha = 1
  // 远近三排云海，下缘不断开。
  for (const [base, size, colors] of [[707, 1.76, far], [804, 2.5, mid], [947, 3.6, close]] as const) {
    const s = size * (tall ? .8 : 1)
    for (let x = -145 * s; x < w; x += s * (94 + random() * 45)) {
      const lift = 80 * Math.pow(Math.abs(2 * (x + 85 * s) / w - 1), 2)
      cloud(c, x, base + random() * 82 - lift, s * (.78 + random() * .56), colors, random() < .5)
    }
  }
  cloud(c, -129, 916, 5.25, ['#486398', '#203964'], false)
  cloud(c, w - 461, 946, 4.35, ['#45679d', '#1f345e'], false)
  const vignette = c.createLinearGradient(0, 700, 0, 900)
  vignette.addColorStop(0, '#0b193800')
  vignette.addColorStop(1, '#091b3e73')
  c.fillStyle = vignette
  c.fillRect(0, 700, w, 200)
}
