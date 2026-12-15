import { Color, DoubleSide, InstancedMesh, MeshBasicMaterial, Object3D, PlaneGeometry } from 'three'
import { crewColors } from '../content/party'
import type { World } from '../game/party'
import { glow, makeActor, shadow, type Copy } from './partyAssets'
import { frontIsland } from './partyBoard'
import { paint } from './partySky'

export function rescue(copy: Copy) {
  const root = frontIsland(copy, 1.7)
  const ship = copy('Lifeboat')
  const light = glow('#ffae4a', 6, .46)
  light.position.set(-.4, 2.9, 2.1)
  root.add(ship, light)
  const actors: ReturnType<typeof makeActor>[] = []
  const feet = Array.from({ length: 8 }, () => shadow(1.67, 1.16))
  root.add(...feet)
  const paper = new InstancedMesh(new PlaneGeometry(.11, .19), new MeshBasicMaterial({ side: DoubleSide }), 92)
  const temp = new Object3D()
  paper.frustumCulled = false
  for (let i = 0; i < paper.count; i++) paper.setColorAt(i, new Color(crewColors[i % 8]!))
  root.add(paper)
  let last: World['players'] | undefined
  let arrival = 0
  function reset() { last = undefined }
  function update(game: World, t: number, reduced: boolean) {
    // 救援时只让实际参加本局的伙伴上台。
    if (!last) {
      last = game.players.filter(p => p.online)
      arrival = t
      actors.splice(0).forEach(a => root.remove(a.root))
      feet.forEach(foot => { foot.visible = false })
      // 后排对准前排两人之间，避免宽耳朵和展开的翅膀遮住伙伴的脸。
      const count = last.length
      const front = count > 4 ? Math.ceil(count / 2) : count
      const back = count - front
      const spacing = front === 4 ? 1.94 : 2.28
      last.forEach((p, i) => {
        const a = makeActor(copy, p.animal)
        const second = i >= front
        const cols = second ? back : front
        const offset = front === back ? (second ? -.32 : .18) : 0
        const x = (i % front + .5 - cols / 2 + offset) * spacing
        const z = back ? (second ? -.83 : 1.37) : .891
        const foot = feet[i]!
        foot.visible = true
        foot.position.set(x, .045, z)
        a.root.position.set(x, .04, z)
        a.root.rotation.y = -.07 * x
        a.root.scale.setScalar(back ? .88 : front === 4 ? 1.025 : 1.135)
        actors.push(a)
        root.add(a.root)
      })
    }
    const elapsed = reduced ? 5 : t - arrival
    ship.position.set(-1.644 - 8 * Math.max(0, 1 - elapsed / 2) ** 3, 2.765 + Math.sin(t * 1.7) * .117, 1.19)
    ship.rotation.set(.07, -.35, Math.sin(t * 1.5) * .082)
    ship.scale.setScalar(.829)
    actors.forEach((a, i) => {
      const jump = Math.max(0, Math.sin((t + i) * 4.9)) * (actors.length > 4 ? .134 : .227)
      a.root.position.y = .039 + (reduced ? 0 : jump)
      a.pose(t + i, 0, true, false, false)
    })
    for (let i = 0; i < paper.count; i++) {
      const offset = i * 1.2642
      const x = 6.25 * Math.sin(offset)
      // 中间的彩纸在队伍身后落下，定格合影时不会遮住五官。
      const z = Math.abs(x) < 4.72 ? -2.4 + .35 * Math.cos(i * 7.4) : 3 * Math.cos(i * 7.4)
      temp.position.set(x + .47 * Math.sin(t * 2 + i),
        6.3 - ((elapsed * (1.156 + (i % 5) * .276) + i * 4.32) % 10), z)
      temp.rotation.set(i + 1.2 * t, i - 2.38 * t, offset + 1.725 * t)
      temp.updateMatrix()
      paper.setMatrixAt(i, temp.matrix)
    }
    paper.instanceMatrix.needsUpdate = true
  }
  function postcard(canvas: HTMLCanvasElement, title: HTMLImageElement) {
    const crew = last ?? []
    const board = document.createElement('canvas')
    paint(board, true, 1600, 1000)
    const photo = document.createElement('canvas')
    photo.width = 1680
    photo.height = 1220
    const c = photo.getContext('2d')!
    c.fillStyle = '#fff9e6'
    c.fillRect(0, 0, photo.width, photo.height)
    c.drawImage(board, 40, 40)
    c.drawImage(canvas, 40, 40, 1600, 1000)
    if (title.naturalWidth) c.drawImage(title, 76, 85, 406, 240)
    c.fillStyle = '#143155'
    c.font = '900 47px "Microsoft YaHei", sans-serif'
    c.fillText('六灯齐亮 · 全员获救', 62, 1117)
    c.font = 'bold 29px "Microsoft YaHei", sans-serif'
    c.fillStyle = '#196b84'
    const stars = crew.reduce((s, p) => s + p.score, 0)
    const saves = crew.reduce((s, p) => s + p.saves, 0)
    const passes = crew.reduce((s, p) => s + p.passes, 0)
    const relay = passes ? '　·　传星 ' + passes + ' 次' : ''
    c.fillText('运回 ' + stars + ' 颗星' + relay + '　·　救援 ' + saves + ' 次', 62, 1176, 510)
    c.fillStyle = '#143155'
    c.textAlign = 'right'
    const names = crew.map(p => p.name + (p.bot ? '（电脑）' : ''))
    for (let i = 0; i < names.length; i += 4) {
      c.fillText(names.slice(i, i + 4).join('  ·  '), 1616, names.length > 4 ? 1113 + i * 14 : 1148, 1020)
    }
    return photo
  }
  return { root, update, reset, postcard }
}
