import { viewport } from '../viewport'
import { Group, Object3D, Vector3 } from 'three'

type Clone = (name: string) => Group

export function paint(canvas: HTMLCanvasElement, night: boolean,
  width = Math.round(viewport.width * Math.min(devicePixelRatio, 1.4)),
  height = Math.round(viewport.height * Math.min(devicePixelRatio, 1.4))) {
  const c = canvas.getContext('2d')!
  let seed = 1902
  const random = () => {
    seed = (seed * 16807) % 2147483647
    return seed / 2147483647
  }
  const w = canvas.width = width
  const h = canvas.height = height
  const scale = Math.max(.5 * w, h * .85)
  const gradient = c.createLinearGradient(0, 0, 0, h)
  const sky = night
    ? ['#141841', '#254578', '#60508a', '#b47d9b', '#496499']
    : ['#388dee', '#50c6fa', '#92e7fa', '#d8f6e7', '#60cfe6']
  ;[0, .26, .51, .72, 1].forEach((t, i) => gradient.addColorStop(t, sky[i]!))
  c.fillStyle = gradient
  c.fillRect(0, 0, w, h)
  const sun = c.createRadialGradient(.2 * w, .08 * h, 0, .21 * w, .09 * h, scale * .68)
  sun.addColorStop(0, night ? '#b1c5ff35' : '#fffef895')
  sun.addColorStop(1, '#ffffff00')
  c.fillStyle = sun
  c.fillRect(0, 0, w, h)
  function cloud(x: number, y: number, size: number, face: string, shade: string) {
    const puffs = Array.from({ length: 10 }, (_, i) => ({
      x: (i - 4.5) * .29, y: random() * .12, r: (.31 + .51 * Math.sin(Math.PI * i / 9)) * (.53 + random() * .66),
    }))
    c.save()
    c.translate(x, y)
    c.scale(size, size * .82)
    for (const [i, color] of [shade, face].entries()) {
      c.fillStyle = color
      c.beginPath()
      c.ellipse(0, .13 - .1 * i, 1.62, .192, 0, 0, Math.PI * 2)
      for (const p of puffs) {
        c.moveTo(p.x + p.r, p.y)
        c.arc(p.x, p.y - .12 * i, p.r, 0, Math.PI * 2)
      }
      c.fill()
    }
    c.restore()
  }
  for (let i = 0; i < 23; i++) {
    const x = random() * w
    const y = random() * h * .7
    c.fillStyle = night ? '#ffe9ee21' : '#ffffff3d'
    c.beginPath()
    c.ellipse(x, y, scale * (.017 + random() * .118), scale * (.001 + random() * .004), -.05, 0, Math.PI * 2)
    c.fill()
  }
  for (let i = 0; i < 11; i++) {
    const x = random() * w, y = h * (.17 + random() * .52)
    cloud(x, y, scale * (.035 + random() * .068), night ? '#bcc6fe1c' : '#fdffff67', night ? '#40497e52' : '#cdecff4d')
  }
  for (let i = -1; i < 12; i++) {
    cloud(w * i / 10, h * (.655 + random() * .15), scale * (.089 + random() * .134),
      night ? '#716ca6' : '#e6fcff', night ? '#534d88' : '#b9e8f7')
  }
  for (let i = -1; i < 9; i++) {
    cloud(w * i / 8, h * (.835 + random() * .12), scale * (.155 + random() * .113),
      night ? '#595589' : '#c2ebfb', night ? '#474a73' : '#91d7f5')
  }
  for (let i = 0; i < 6; i++) {
    cloud(i / 5 * w, h * 1.11, scale * (.242 + random() * .12),
      night ? '#363d70' : '#f3fcff', night ? '#2c3269' : '#ceeffb')
  }
  for (let i = 0; i < (night ? 270 : 48); i++) {
    const x = random() * w, y = random() * h * .9, r = scale * (.0011 + random() * .003)
    c.fillStyle = random() > .66 ? '#fffde7' : '#ffffff99'
    c.beginPath()
    if (i % 5 === 0) {
      for (let j = 0; j < 8; j++) {
        const a = j * Math.PI / 4, s = j % 2 === 0 ? 2.84 * r : .65 * r
        c.lineTo(x + s * Math.cos(a) * .73, y + s * Math.sin(a))
      }
    } else c.arc(x, y, r * .72, 0, Math.PI * 2)
    c.fill()
  }
}

export function partySky(clone: Clone, day: HTMLCanvasElement, night: HTMLCanvasElement) {
  const root = new Group()
  const objects: { model: Object3D, x: number, y: number, scale: number, bird: boolean }[] = []
  const pieces: [string, number, number, number][] = [
    ['Outcrop', .034, .55, .84], ['Outcrop', .948, .576, .79], ['Balloon', .371, .206, .47],
    ['Outcrop', .366, .792, .49], ['Balloon', .938, .399, .32],
    ['Gull', .474, .14, .57], ['Gull', .513, .117, .361], ['Gull', .092, .299, .439],
  ]
  for (const [name, x, y, scale] of pieces) {
    const model = clone(name)
    model.traverse(child => { child.castShadow = child.receiveShadow = false })
    model.rotation.y = name === 'Gull' ? .26 : .52 + x * 2
    root.add(model)
    objects.push({ model, x, y, scale, bird: name === 'Gull' })
  }
  function layout() {
    paint(day, false)
    paint(night, true)
  }
  layout()
  const position = new Vector3()
  function update(t: number, camera: import('three').OrthographicCamera, home: boolean, darkness: number) {
    night.style.opacity = String(darkness)
    const width = camera.right * 2, height = camera.top * 2
    const size = Math.min(width / 14, height / 10)
    const mobile = viewport.height > viewport.width
    objects.forEach(({ model, x, y, scale, bird }, i) => {
      let sx = x, sy = y
      if (!home) {
        sx = [.067, .944, .102, .87, .905, .168, .21, .861][i]!
        sy = [.35, .736, .859, .17, .487, .3, .276, .195][i]!
      } else if (mobile) {
        sx = [.033, .98, .06, .12, .914, .77, .845, .159][i]!
        sy = [.61, .574, .294, .769, .272, .248, .259, .234][i]!
      }
      const dx = bird ? Math.sin(t * .24 + i / 6) * .049 : .011 * Math.sin(t * .13 + i)
      const dy = .014 * Math.sin(t * (bird ? 1.6 : .45) + i)
      position.set((sx - .5 + dx) * width, (.5 - sy + dy) * height, -46)
      model.position.copy(position.applyMatrix4(camera.matrixWorld))
      model.scale.setScalar(scale * size * (home ? 1 : .79))
      model.rotation.z = bird ? Math.sin(t * 1.8 + i) * .179 : Math.cos(t * .4 + i) * .045
    })
  }
  return { root, layout, update }
}
