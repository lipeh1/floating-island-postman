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
      last.forEach((p, i) => {
        const a = makeActor(copy, p.animal)
        const second = i >= 4
        const cols = second ? last!.length - 4 : Math.min(last!.length, 4)
        const x = ((i % 4) + .5 - cols / 2) * (last!.length > 4 ? 1.8 : 1.94) - (second ? .79 : 0)
        const z = last!.length > 4 ? second ? -.64 : 1.37 : .891
        const foot = feet[i]!
        foot.visible = true
        foot.position.set(x, .045, z)
        a.root.position.set(x, .04, z)
        a.root.rotation.y = -.07 * x
        a.root.scale.setScalar(last!.length > 4 ? .88 : last!.length >= 4 ? 1.025 : 1.19)
        actors.push(a)
        root.add(a.root)
      })
    }
    const elapsed = reduced ? 5 : t - arrival
    ship.position.set(-1.644 - 8 * Math.max(0, 1 - elapsed / 2) ** 3, 2.765 + Math.sin(t * 1.7) * .117, 1.19)
    ship.rotation.set(.07, -.35, Math.sin(t * 1.5) * .082)
    ship.scale.setScalar(.829)
    actors.forEach((a, i) => {
      a.root.position.y = .039 + Math.max(0, Math.sin((t + i) * 4.9)) * .227
      a.pose(t + i, 0, true, false, false)
    })
    for (let i = 0; i < paper.count; i++) {
      const offset = i * 1.2642
      temp.position.set(6.25 * Math.sin(offset) + .47 * Math.sin(t * 2 + i),
        6.3 - ((elapsed * (1.156 + (i % 5) * .276) + i * 4.32) % 10), Math.cos(i * 7.4) * 3)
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
