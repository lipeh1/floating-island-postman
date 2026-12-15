import type { ViewId } from '../content/views'

// 远景只在尺寸或取景主题变化时重绘。纸边的阴影、星空和纤维使用同一组固定随机数。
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
  for (const s of [1.34, 1.47]) {
    c.beginPath()
    c.strokeStyle = '#ffe4ad47'
    c.lineWidth = .018
    c.arc(0, 0, s, .02, s === 1.34 ? 4.65 : 2.3)
    c.stroke()
  }
  const brass = c.createLinearGradient(-.2, -1, 0, 1)
  brass.addColorStop(0, '#fff6c4')
  brass.addColorStop(.72, '#ffdf89')
  brass.addColorStop(1, '#ffa868')
  c.fillStyle = brass
  c.shadowColor = '#ffd28577'
  c.shadowBlur = 15
  c.fill(new Path2D('M.38 -.925A1 1 0 1 0 .38 .925A.939 .939 0 0 1 .38 -.925'))
  c.translate(.37, .11)
  c.rotate(.58)
  c.fillStyle = '#ffeab2'
  c.fill(new Path2D('M0-.36Q.035-.03.26 0Q.03.03 0 .36Q-.03.03-.26 0Q-.03-.03 0-.36'))
  c.restore()
}

const palettes = {
  dusk: ['#081836', '#17376a', '#326dad', '#9b93cf', '#ffad92', '#ffdc9b', '#756f9a', '#193757'],
  whale: ['#0c2855', '#155175', '#179999', '#58c9cc', '#c1fff0', '#fee4af', '#388594', '#083950'],
  sail: ['#502960', '#b55069', '#ec8461', '#ffb35c', '#ffe49d', '#ffbd82', '#9e5468', '#312850'],
  stars: ['#050f30', '#25235f', '#524193', '#9673ce', '#e5a5cc', '#beaace', '#715e92', '#201857'],
}

export function paintSky(canvas: HTMLCanvasElement, width: number, height: number, view?: ViewId, pixelRatio = Math.min(2, devicePixelRatio)) {
  const random = randomGenerator()
  canvas.width = width * pixelRatio
  canvas.height = height * pixelRatio
  const c = canvas.getContext('2d')!
  const w = width / height * 900
  c.scale(canvas.height / 900, canvas.height / 900)
  const night = c.createLinearGradient(0, 0, 0, 900)
  const colors = palettes[view ?? 'dusk']
  const stops = [0, .22, .445, .566, .686, .732, .82, 1]
  colors.forEach((color, i) => night.addColorStop(stops[i]!, color))
  c.fillStyle = night
  c.fillRect(0, 0, w, 900)
  haze(c, w * .618, 360, 440, view === 'sail' ? '#ffc94f77' : '#3be3ed64')
  haze(c, w * .19, 442, 580, '#5c469f57')
  haze(c, w * .76, 624, 347, '#ffdfb263')
  // 远方的星带有一层层薄纱，云隙间露出暮色。
  for (let i = 0; i < 19; i++) {
    const g = c.createLinearGradient(0, 0, .72 * w, 315)
    g.addColorStop(0, '#1cecd000')
    g.addColorStop(.5, '#8ca4ff08')
    g.addColorStop(.76, '#86e7ed0b')
    g.addColorStop(1, '#358dea01')
    c.fillStyle = g
    c.beginPath()
    c.moveTo(0, 122 + i * 6)
    c.bezierCurveTo(.32 * w, 580, .48 * w, 107 + i * 8, .94 * w, -35 + 6 * i)
    c.bezierCurveTo(.53 * w, 156, .39 * w, 570, 0, 281 + 4 * i)
    c.fill()
  }
  for (let i = 0; i < w / 1.42; i++) {
    const x = random() * w
    const y = random() * 650
    const r = random() ** 6 * 1.39 + .37
    c.fillStyle = random() > .28 ? '#fffae8' : '#b7edff'
    c.globalAlpha = (.39 + random() * .61) * (1 - y / 770)
    c.beginPath()
    if (i % 25 === 0) {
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
  for (const [cx, cy, scale] of [[.042, 161, .9], [.508, 84, .72], [.882, 319, 1]] as const) {
    if (tall && cx !== .042) continue
    c.save()
    c.translate(w * cx, cy)
    c.scale(scale * (tall ? .65 : 1), scale)
    c.strokeStyle = '#fff3bf4a'
    c.lineWidth = .89
    c.setLineDash([4.1, 5.2])
    c.beginPath()
    for (const [x, y] of [[0, 0], [50, -41], [86, 21], [149, 38], [193, -24], [134, -42], [86, 21]] as const) {
      c.lineTo(x,y)
      haze(c, x, y, 10, '#ffde9b42')
      c.fillStyle = '#ffefcb'
      c.fillRect(x - 1.65, y - 1.65, 3.3, 3.3)
    }
    c.stroke()
    c.restore()
  }
  if (view === 'sail' || view === 'whale') {
    const x = w * (tall ? .217 : .399)
    const y = tall ? 142 : view === 'sail' ? 294 : 186
    const r = tall ? 43 : 94
    haze(c, x, y, r * 3.1, '#ffe4a695')
    const disk = c.createLinearGradient(x, y - r, x, y + r)
    disk.addColorStop(0, '#fffed9')
    disk.addColorStop(1, view === 'sail' ? '#ffe59d' : '#b8ebe4')
    c.beginPath()
    c.arc(x, y, r, 0, Math.PI * 2)
    c.fillStyle = disk
    c.fill()
    if (view === 'sail') {
      c.strokeStyle = '#5f304dcc'
      c.lineWidth = 3
      for (let i = 0; i < 6; i++) {
        const u = w * .62 + Math.sin(i * 2.356) * (tall ? 88 : 112), v = y - 112 + i * 10
        c.beginPath()
        c.moveTo(u - 11, v - 4)
        c.quadraticCurveTo(u - 3, v - 5, u, v)
        c.quadraticCurveTo(u + 4, v - 7, u + 11, v - 7)
        c.stroke()
      }
    }
  } else moon(c, w * (tall ? .835 : .861), tall ? 106 : 157, tall ? 26 : 51)
  const far = view === 'whale' ? ['#fff9c9','#9bdfd9','#72aab5'] : ['#ffdab4', '#ef9ca5', '#ab82b2']
  const mid = view === 'sail' ? ['#ffb887','#d0737f','#8a4e75'] : view === 'whale' ? ['#9bdad8','#62b6c0','#3a6e93'] : ['#c69bc3', '#827cb5', '#4b5d9b']
  const close = view === 'sail' ? ['#b77588','#794b7c','#494068'] : ['#6c88be', '#334887', '#1d3367']
  for (const [x, y, scale] of [[.02, 336, .91], [.42, 404, .49], [.93, 339, .86], [.51, 221, .37], [.84, 451, .49]] as const) {
    c.globalAlpha = .38
    const s = scale * Math.min(1.32, w / 1130)
    cloud(c, w * x - s * 95, y, s, mid, false)
  }
  c.globalAlpha = 1
  // 远近三排云海，下缘不断开。
  for (const [base, size, colors] of [[673, .82, far], [737, 1.65, far], [804, 2.5, mid], [947, 3.6, close]] as const) {
    const s = size * (tall ? .8 : 1)
    for (let x = -145 * s; x < w; x += s * (94 + random() * 45)) {
      const lift = 80 * Math.pow(Math.abs(2 * (x + 85 * s) / w - 1), 2)
      cloud(c, x, base + random() * 82 - lift, s * (.78 + random() * .56), colors, random() < .5)
    }
  }
  cloud(c, -179, 922, 4.83, ['#375785', '#132b54'], false)
  cloud(c, w - 371, 956, 5.43, ['#39609b', '#172c5b'], false)
  const vignette = c.createLinearGradient(0, 700, 0, 900)
  vignette.addColorStop(0, '#0b193800')
  vignette.addColorStop(1, '#091b3e73')
  c.fillStyle = vignette
  c.fillRect(0, 700, w, 200)
  for (const side of [-1, 1]) {
    c.save()
    if (side === 1) { c.translate(w, 0); c.scale(-1, 1) }
    for (let i = 0; i < (tall ? 4 : 16); i++) {
      const x = i * 18 - 1
      const h = ((tall ? 94 : 229) + random() * 92) * Math.exp(-x / 162)
      c.save()
      c.translate(x, 934 - 30 * random())
      c.scale(h / 100, h / 100)
      c.fillStyle = i % 2 ? '#102343' : '#0c1936'
      c.fill(new Path2D('M-2 0V-14L-26 -12 -13 -32 -22 -29 -10 -49 -17 -47 -5 -70 -9 -68 0 -100 9 -68 6 -69 16 -47 10 -49 23 -29 13 -32 26 -12 2 -14V0Z'))
      c.restore()
    }
    c.restore()
  }
  for (let i = 0; i < w / 11; i++) {
    const x = w * random(), y = 610 + random() * 334
    const r = 1 + random() ** 2 * 3
    haze(c, x, y, r * 5, '#ffad4261')
    c.fillStyle = i % 3 ? '#ffecafa1' : '#ffcea6'
    c.beginPath()
    c.arc(x, y, r * .58, 0, 2 * Math.PI)
    c.fill()
  }
}

// 云朵在单独的小画布上绘制一次，飞行时只更新位置与远近。
let mist: HTMLCanvasElement | undefined
function flyThrough(c: CanvasRenderingContext2D, progress: number, width: number) {
  if (!mist) {
    mist = document.createElement('canvas')
    mist.width = 700
    mist.height = 282
    cloud(mist.getContext('2d')!, 50, 212, 3, ['#fff2d8', '#f3ccdb', '#9d9ed7'], false)
  }
  c.save()
  for (let i = 0; i < 12; i++) {
    const f = (progress * 3.6 + i * .217) % 1
    const size = .085 + .82 * f ** 2
    const dx = width * (.124 + .722 * f ** 2) * (i % 2 ? -1 : 1)
    const y = 400 + f ** 2 * (168 + (i * 715) % 265) + Math.sin(i * 39) * 104
    c.globalAlpha = Math.min(.79, f * 1.27, (1 - f) * 8, progress * 9, (1 - progress) * 8)
    c.drawImage(mist, width / 2 + dx - size * 350, y - size * 100, size * 700, size * 282)
  }
  c.restore()
}

export function streaks(canvas: HTMLCanvasElement, time: number, shower: boolean, progress?: number) {
  const ctx = canvas.getContext('2d')!
  const w = canvas.width, h = canvas.height
  ctx.clearRect(0, 0, w, h)
  ctx.save()
  ctx.scale(h / 900, h / 900)
  const extent = w / h * 900
  if (progress !== undefined) flyThrough(ctx, progress, extent)
  for (let i = 0; i < (shower ? 19 : 3); i++) {
    const p = (time * (shower ? .24 : .066) + .327 * i + .13) % 1
    const x = extent * ((.281 + i * .618) % 1) + (shower ? 180 : 124) - p * 410
    const y = (i * 87 % (shower ? 361 : 217)) - 57 + p * 243
    const size = (shower ? 1.3 : .58) * (1 + .361 * Math.sin(i * 14))
    ctx.globalAlpha = Math.sin(p * Math.PI) ** 2 * (shower ? .94 : .71)
    ctx.save()
    ctx.translate(x, y)
    ctx.rotate(-.535)
    ctx.scale(size, size)
    const tail = ctx.createLinearGradient(0, 0, 170, 0)
    tail.addColorStop(0, '#fff7cd')
    tail.addColorStop(.13, '#ffde98a3')
    tail.addColorStop(1, '#ffc9b000')
    ctx.fillStyle = tail
    ctx.fill(new Path2D('M0 -2L170 0 0 2Z'))
    haze(ctx, 0, 0, 19, '#ffcb6699')
    ctx.fillStyle = '#fff6c9'
    ctx.fill(new Path2D('M0-9Q1-1 7 0Q1 1 0 9Q-1 1-7 0Q-1-1 0-9'))
    ctx.restore()
  }
  ctx.restore()
}
