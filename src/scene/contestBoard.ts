import { BufferGeometry, Group, Line, LineDashedMaterial, OrthographicCamera, Vector3 } from 'three'
import { inkColors } from '../content/party'
import { distance, hexes, LIMIT } from '../game/archipelago'
import { course, gate, highGate, windPads } from '../game/contests'
import type { Player, World } from '../game/party'
import { viewport } from '../viewport'
import { circle, glow, shadow, type Copy } from './partyAssets'

export function contestBoard(copy: Copy, labels: HTMLElement) {
  const root = new Group()
  const track = new Group()
  const pads = new Group()
  root.add(track, pads)
  for (const { x, z } of windPads) {
    const pad = copy('WindPad')
    pad.position.set(x, -.075, z)
    pad.rotation.y = Math.atan2(-z, x)
    pads.add(pad)
  }
  for (const index of [1, 3, 6, 12, 15, 17]) {
    const flag = copy('RaceFlag')
    const { x, z } = hexes[index]!
    flag.position.set(x * 1.16, 0, z * 1.13)
    flag.scale.setScalar(.83)
    if (x < 0) flag.rotation.y = Math.PI
    track.add(flag)
  }
  const waypoints = [...course, course[0]!].map(index => new Vector3(hexes[index]!.x, .029, hexes[index]!.z))
  const route = new Line(new BufferGeometry().setFromPoints(waypoints),
    new LineDashedMaterial({ color: '#ffffe8', dashSize: .31, gapSize: .22 }))
  route.computeLineDistances()
  track.add(route)
  for (const index of course) {
    const checkpoint = circle(.56, '#ffffe8', .105)
    checkpoint.position.set(hexes[index]!.x, .031, hexes[index]!.z)
    track.add(checkpoint)
  }
  const crown = copy('Crown')
  const shine = glow('#ffb100', 3.05, .71)
  const sun = copy('SunGate')
  const sky = copy('SkyGate')
  const gateShade = shadow(2.6, .83, .45)
  const target = circle(1.34, '#fffcdc', .11)
  const ahead = circle(1.15, '#fffcdc', .095)
  ahead.material.opacity = .7
  const badge = document.createElement('div')
  badge.className = 'gate-badge'
  labels.appendChild(badge)
  const projected = new Vector3()
  const path = Array.from({ length: 24 }, (_, i) => circle(i % 2 ? .091 : .135, '#fffef0', i % 2 ? .091 : .135))
  const splash = Array.from({ length: LIMIT }, (_, i) => {
    const pail = copy('InkPail')
    const wave = circle(1, inkColors[i]!, .105)
    pail.scale.setScalar(.56)
    root.add(pail, wave)
    return { pail, wave }
  })
  root.add(crown, shine, sun, sky, target, ahead, gateShade, ...path)
  function update(game: World, local: Player, camera: OrthographicCamera, t: number) {
    const race = game.mode === 'race'
    const paint = game.mode === 'paint'
    const finish = game.phase === 'win'
    const point = race ? gate(game, local.score) : undefined
    const high = highGate(local.score)
    const next = gate(game, local.score + 1)
    const holder = game.players.find(p => p.id === game.contest.owner)
    root.visible = game.mode !== 'rescue'
    crown.visible = game.mode === 'crown'
    track.visible = race
    pads.visible = crown.visible
    shine.visible = crown.visible || race
    target.visible = crown.visible || race
    sky.visible = !!point && high
    sun.visible = !!point && !high
    ahead.visible = !!next
    gateShade.visible = !!point
    badge.hidden = !point || finish
    if (crown.visible) {
      const pos = holder?.id === local.id ? local : holder ?? hexes[9]!
      const y = holder ? holder.y + (holder.animal === 'bunny' ? 2.25 : 1.93) : .62
      crown.position.set(pos.x, y + Math.sin(3 * t) * .087, pos.z)
      crown.rotation.set(-.28, Math.sin(t * 2) * .28, .09)
      crown.scale.setScalar(holder ? 1 : 1.17)
      shine.position.copy(crown.position)
      shine.position.y += .33
      shine.material.color.set('#ffb52c')
      target.position.set(pos.x, .066, pos.z)
      target.material.color.set('#ffcc18')
      target.scale.setScalar((holder ? .85 : 1) + .055 * Math.sin(t * 5))
    }
    if (point) {
      const ring = high ? sky : sun
      ring.position.set(point.x, (high ? 2.14 : 1.09) + .045 * Math.sin(t * 3), point.z)
      ring.rotation.x = -.54
      gateShade.position.set(point.x, .059, point.z)
      target.position.set(point.x, .066, point.z)
      target.material.color.set(high ? '#00edff' : '#ffde43')
      target.scale.setScalar(1 + Math.sin(t * 4) * .058)
      shine.position.copy(ring.position)
      shine.material.color.set(high ? '#00d9ff' : '#ffba39')
      if (next) ahead.position.set(next.x, .064, next.z)
      const caption = (local.score + 1) + (high ? ' · 跳' : '')
      if (badge.textContent !== caption) badge.textContent = caption
      badge.classList.toggle('high', high)
      projected.copy(ring.position)
      projected.y += 1.65
      projected.project(camera)
      const x = (projected.x + 1) * viewport.width / 2
      const y = (1 - projected.y) * viewport.height / 2
      badge.style.transform = 'translate(' + Math.round(x) + 'px,' + Math.max(23, Math.round(y)) + 'px) translate(-50%, -100%)'
    }
    const length = point ? distance(local, point) : 0
    const count = Math.min(path.length, Math.max(0, Math.floor((length - .75) / .49)))
    path.forEach((dot, i) => {
      dot.visible = i < count
      if (!point || !dot.visible) return
      const k = .067 + .86 * (i + (t * 2.8) % 1) / count
      dot.position.set(local.x + (point.x - local.x) * k, .087, local.z + (point.z - local.z) * k)
      dot.material.color.set(i % 2 ? '#fffde5' : high ? '#006fad' : '#c05012')
    })
    splash.forEach(({ pail, wave }, i) => {
      const p = game.players.find(p => p.id === i + 1 && p.online)
      const age = p ? game.time - p.splash : 10
      const preview = paint && game.phase === 'lobby' && i === 0
      wave.visible = paint && age < .59 && t !== 0
      pail.visible = preview || (paint && age < .82)
      if (preview) {
        pail.scale.setScalar(1)
        pail.position.set(0, .09, -4)
        pail.rotation.z = -.08
      } else if (p && pail.visible) {
        pail.scale.setScalar(.62)
        pail.position.set(p.x + .64, p.y + 1.47, p.z)
        pail.rotation.z = -1.25 + (t ? age * .96 : 0)
        wave.position.set(p.x, .106, p.z)
        wave.scale.setScalar(1 + age * 7)
        wave.material.opacity = 1 - age / .59
      }
    })
  }
  return { root, update }
}
