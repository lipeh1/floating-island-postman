import { viewport } from '../viewport'
import {
  AdditiveBlending, CircleGeometry, DoubleSide, Group, Mesh, MeshBasicMaterial, MeshStandardMaterial,
  OrthographicCamera, PointLight, RingGeometry, Vector3,
} from 'three'
import { crewColors, inkColors, reactions } from '../content/party'
import { gamePath } from '../paths'
import {
  distance, dock, floorY, hexes, highGround, posts, tileAt, tileY, weatherAt, type Point, type Weather,
} from '../game/archipelago'
import { ground, interaction, lightProgress, RELAY_TIME, type Player, type World } from '../game/party'
import { circle, glow, makeActor, shadow, type Copy } from './partyAssets'
import { contestBoard } from './contestBoard'

function at(group: Group, point: Point, y: number) {
  group.position.set(point.x, y, point.z)
  return group
}

function hexTile(copy: Copy, index: number, point: Point) {
  const group = at(copy('Tile' + ((index * 7 + Math.floor(index / 4)) % 3)), point, 0)
  const overlay = new Mesh(new CircleGeometry(2.13, 6, Math.PI / 2), new MeshBasicMaterial({
    transparent: true, opacity: .58, depthWrite: false,
  }))
  overlay.rotation.x = -Math.PI / 2
  overlay.position.y = .018
  const outline = new Mesh(new RingGeometry(1.98, 2.145, 6, 1, Math.PI / 2),
    new MeshBasicMaterial({ side: DoubleSide }))
  outline.position.y = .026
  outline.rotation.x = -Math.PI / 2
  group.add(overlay, outline)
  function update(w: Weather, time: number, game: World, self: number) {
    group.position.y = tileY(index, w)
    group.visible = group.position.y > -3
    if (game.mode === 'paint') {
      const owner = game.contest.tiles[index]!
      overlay.visible = true
      outline.visible = !!owner
      overlay.material.color.set(owner ? inkColors[owner - 1]! : '#efe9da')
      overlay.material.opacity = owner ? .88 : .68
      outline.material.color.set(owner === self ? '#fffef1' : inkColors[owner - 1] ?? '#fff')
      return
    }
    const fracture = w.broken.includes(index)
    const tide = w.event === 'tide' && highGround.includes(index)
    outline.visible = overlay.visible = w.age < 26 && (fracture || tide)
    if (overlay.visible) {
      overlay.material.color.set(fracture ? '#fa2641' : '#00dada')
      outline.material.color.set(fracture ? '#ff5423' : '#99fff4')
      overlay.material.opacity = (fracture ? .61 : .26) + Math.sin(time * 6) * .11
    }
  }
  return { group, update }
}

function makePickup(copy: Copy) {
  const root = new Group()
  const models = { star: copy('Spark'), gold: copy('Spark'), gear: copy('Cog'), shield: copy('Heart'), speed: copy('Bolt') }
  models.gold.scale.setScalar(1.38)
  const light = glow('#fff18b', 1.82)
  const parcel = copy('Drop')
  const spot = shadow(.96, .67, .23)
  root.add(...Object.values(models), light, parcel, spot)
  function update(world: World, w: Weather, t: number, index: number) {
    const pickup = world.pickups[index]
    root.visible = false
    if (!pickup) return
    const y = floorY(pickup, w)
    const remaining = pickup.ready - world.time
    const falling = w.event === 'supply' && pickup.type !== 'star' && remaining > 0 && remaining < 5.7
    if ((!falling && remaining > 0) || (y < -1 && w.event !== 'whale')) return
    const h = pickup.type === 'gold' && w.event === 'whale' ? .5 : y
    root.visible = true
    at(root, pickup, h + .05)
    for (const m of Object.values(models)) m.visible = false
    parcel.visible = falling
    light.visible = !falling
    if (falling) {
      parcel.position.y = remaining * .94
      parcel.rotation.z = .18 * Math.sin(t * 3 + index)
      return
    }
    const item = models[pickup.type]
    item.visible = true
    item.position.y = .88 + Math.sin(t * 3 + index) * .12
    item.rotation.set(-.67, .47 * Math.sin(t * 2 + index), .11 * Math.cos(t * 3 + index))
    light.position.copy(item.position)
    light.position.z -= .13
    light.material.opacity = world.time < pickup.ready + .46 ? 1 : .79
  }
  return { root, update }
}

function actorLabel(parent: HTMLElement) {
  const el = document.createElement('div')
  el.className = 'nametag'
  const face = new Image()
  face.className = 'reaction'
  const text = document.createElement('span')
  el.append(text, face)
  parent.appendChild(el)
  return { el, face, text }
}

function participant(copy: Copy, parent: HTMLElement, player: Player) {
  const { id, animal } = player
  const avatar = makeActor(copy, animal)
  const view = new Group()
  view.add(avatar.root)
  const labels = actorLabel(parent)
  labels.el.dataset.animal = animal
  const ink = crewColors[id - 1]!
  labels.el.style.setProperty('--ink-player', ink)
  labels.el.style.setProperty('--my-ink', inkColors[id - 1]!)
  const spot = shadow(1.7, 1.34)
  const selection = circle(.78, ink, .098)
  const power = circle(.83, '#00ffff')
  const star = copy('Spark')
  const gear = copy('Cog')
  const spark = glow('#fff184', 2)
  const line = new Mesh(new CircleGeometry(.084, 10), new MeshBasicMaterial({ color: '#fff6d1' }))
  const life = circle(.664, '#ff6349', .173)
  const root = new Group()
  root.add(view, spot, selection, power, star, gear, spark, life, line)
  const coord = new Vector3()
  const position = new Vector3()
  const lash = new Vector3()
  let fresh = true
  function update(p: Player, game: World, w: Weather, camera: OrthographicCamera, self: boolean, t: number, dt: number, receiver?: number) {
    root.visible = p.online
    labels.el.hidden = !p.online
    if (!p.online) {
      fresh = true
      return
    }
    const y = ground(game, p, w)
    position.set(p.x, p.y, p.z)
    const gain = 1 - Math.exp(-(self ? 38 : 18) * dt)
    if (fresh || view.position.distanceTo(position) > 2.7) view.position.copy(position)
    else view.position.lerp(position, gain)
    const a = p.yaw - view.rotation.y
    view.rotation.y += Math.atan2(Math.sin(a), Math.cos(a)) * (fresh ? 1 : Math.min(1, dt * 18))
    fresh = false
    const carrying = game.crates.some(c => c.owner === p.id)
    const wave = p.emote === 'wave' && p.emoteEnd > game.time
    const x = view.position.x, z = view.position.z
    const run = Math.min(1, Math.hypot(p.vx, p.vz) * .27)
    avatar.pose(t + id * 1.259, run, wave, p.y > y + .2, carrying, !p.hp)
    avatar.root.rotation.x = -.094
    view.scale.setScalar(.89)
    spot.position.set(x, y + .035, z)
    spot.visible = y >= -.5
    spot.material.opacity = .4 / (1 + Math.max(0, p.y - y))
    const level = Math.max(y + .074, w.water + .026, p.y - .27)
    selection.position.set(x, level, z)
    selection.visible = (self || game.mode !== 'rescue') && !!p.hp
    selection.material.color.set(game.mode === 'paint' && self ? '#ffffff' : ink)
    selection.material.opacity = self ? 1 : .72
    power.visible = p.shield > game.time || p.boost > game.time
    power.position.set(x, level + .024, z)
    power.material.color.set(p.shield > game.time ? '#faffff' : '#65ffff')
    power.scale.setScalar(1.08 + .07 * Math.sin(t * 4))
    life.visible = !p.hp
    life.position.set(x, y + .295, z)
    line.visible = p.hook >= 0
    if (line.visible) {
      const post = posts[p.hook]!
      lash.set(post.x - x, 0, post.z - z)
      line.position.set(x + lash.x / 2, view.position.y + .76, z + lash.z / 2)
      line.scale.x = lash.length() * 6.4
      line.rotation.y = -Math.atan2(lash.z, lash.x)
    }
    const arc = p.relay && t ? Math.max(0, 1 - (game.time - p.relay.at) / RELAY_TIME) : 0
    const value = p.star || (arc ? p.relay!.value : 0)
    star.visible = value === 1 || value === 3
    gear.visible = value === 2
    spark.visible = !!value
    if (value) {
      const item = value === 2 ? gear : star
      item.scale.setScalar(value === 3 ? 1.04 : .756)
      item.rotation.set(-.66, 0, Math.sin(t * 4) * .17)
      item.position.set(x + .51, view.position.y + (carrying ? 2.74 : 1.75), z)
      if (arc && p.relay) {
        const start = p.relay
        item.position.lerp(lash.set(start.x + .51, start.y + 1.75, start.z), arc)
        item.position.y += 5 * arc * (1 - arc)
        item.rotation.z += arc * 2 * Math.PI
      }
      spark.position.copy(item.position)
      spark.scale.setScalar(arc ? 2.8 : 2)
    }
    const crowned = p.id === game.contest.owner
    const crowded = game.mode !== 'rescue' && game.players.some(q => q.id !== id && q.online && distance(p, q) < 2.38)
    const below = self && !crowned && crowded
    const head = crowned ? 3.45 : carrying ? 2.92 : p.hp ? 2.084 : 1.264
    coord.set(x, view.position.y + (below ? -.86 : head), z).project(camera)
    labels.el.style.transform = 'translate3d(' + Math.round((coord.x + 1) * viewport.width / 2) + 'px,' +
      Math.max(23, Math.min(viewport.height - 24, Math.round((1 - coord.y) * viewport.height / 2))) +
      'px,0) translate(-50%,' + (below ? '0' : '-100%') + ')'
    labels.el.classList.toggle('crowded', crowded && !self && !crowned)
    labels.el.classList.toggle('below', below)
    labels.el.classList.toggle('holder', crowned)
    labels.el.classList.toggle('self', self)
    labels.el.classList.toggle('receiver', p.id === receiver)
    const title = (p.bot ? '电脑·' : '') + p.name
    if (labels.text.textContent !== title) labels.text.textContent = title
    labels.face.hidden = !p.emote || p.emoteEnd <= game.time
    if (!labels.face.hidden && p.emote && labels.face.dataset.last !== p.emote) {
      labels.face.dataset.last = p.emote
      labels.face.alt = reactions[p.emote]
      labels.face.src = gamePath('party/' + p.emote + '.svg')
    }
  }
  function dispose() {
    for (const mesh of [spot, selection, power, life, line]) {
      mesh.geometry.dispose()
      mesh.material.dispose()
    }
    spark.material.dispose()
    labels.el.remove()
  }
  return { root, dispose, animal, update }
}

function lighthouse(copy: Copy) {
  const root = new Group()
  root.add(copy('Beacon'))
  const lantern = copy('Lantern')
  const bulb = lantern.children[0] as Mesh
  const glass = (bulb.material as MeshStandardMaterial).clone()
  bulb.material = glass
  const light = glow('#ffbd52', 4.9)
  light.position.set(0, 3.75, .14)
  root.add(lantern, light)
  function power(charge: number) {
    light.material.opacity = charge * .91
    glass.color.setScalar(.19 + charge * .81)
    glass.emissive.set('#ffc345')
    glass.emissiveIntensity = charge * 1.85
  }
  return { root, power }
}

export function partyBoard(copy: Copy, labels: HTMLElement) {
  const root = new Group()
  const contest = contestBoard(copy, labels)
  root.add(contest.root)
  const tiles = hexes.map((point, i) => hexTile(copy, i, point))
  root.add(...tiles.map(t => t.group))
  const tower = lighthouse(copy)
  tower.root.position.set(0, 0, -6.95)
  tower.root.scale.setScalar(.836)
  root.add(tower.root)
  const lamps = Array.from({ length: 6 }, (_, i) => {
    const post = copy('Sconce')
    const wick = copy('Wick')
    const glass = wick.children[0] as Mesh
    const mat = (glass.material as MeshStandardMaterial).clone()
    glass.material = mat
    const shine = glow('#ffc146', 2.05, .94)
    shine.position.y = .65
    post.add(wick, shine)
    const x = (i < 3 ? -1 : 1) * (1.41 + (i % 3) * 1.11)
    post.position.set(x, 0, -7.64)
    root.add(post)
    return { post, mat, shine }
  })
  const torch = new PointLight(0x9be8ff, 0, 5)
  root.add(torch)
  const bank = circle(1.58, '#fff9ac', .125)
  const target = circle(1.448, '#ff9722', .046)
  const gem = copy('Spark')
  const halo = glow('#ffe773', 3.25)
  gem.rotation.x = -.75
  root.add(bank, target, gem, halo)
  const markers = posts.map(post => {
    const o = copy('Anchor')
    o.add(circle(.502, '#ffef86'))
    root.add(o)
    return { o, post }
  })
  const crates = Array.from({ length: 4 }, () => copy('Crate'))
  root.add(...crates)
  const path = Array.from({ length: 6 }, () => circle(.087, '#fffa96', .087))
  root.add(...path)
  const items = Array.from({ length: 12 }, () => makePickup(copy))
  root.add(...items.map(o => o.root))
  const whale = copy('Ferry'), twister = copy('Twister')
  root.add(whale, twister)
  const sea = new Mesh(new CircleGeometry(38, 96), new MeshBasicMaterial({
    transparent: true, color: '#00bccf', opacity: .68, depthWrite: false,
  }))
  sea.rotation.x = -Math.PI / 2
  root.add(sea)
  const ripples = Array.from({ length: 21 }, (_, i) => {
    const ripple = circle(1.057, '#fffde4', .083)
    ripple.material.blending = AdditiveBlending
    ripple.position.set(Math.sin(12.463 * i * i) * 14, 0, Math.cos(i * .933) * 8)
    root.add(ripple)
    return ripple
  })
  const players = new Map<number, ReturnType<typeof participant>>()
  function remove(id: number) {
    const a = players.get(id)
    if (!a) return
    root.remove(a.root)
    a.dispose()
    players.delete(id)
  }
  function clear() {
    for (const id of players.keys()) remove(id)
  }
  function update(game: World, local: Player, camera: OrthographicCamera, t: number, dt: number) {
    const w = weatherAt(game)
    const flood = w.event === 'tide'
    const dark = w.event === 'night' && !game.repaired
    const rescue = game.mode === 'rescue'
    const finished = rescue && game.phase === 'win'
    contest.update(game, local, camera, t)
    tower.root.visible = bank.visible = target.visible = gem.visible = halo.visible = rescue
    const lit = game.goal > 0 ? Math.min(1, game.total / game.goal) : .45
    const fog = finished ? .68 : dark ? w.intensity * .92 : .09 * lit
    const progress = lightProgress(game)
    lamps.forEach(({ post, mat, shine }, index) => {
      const active = !dark && index < progress.lit
      post.position.y = tileY(tileAt(post.position), w)
      post.visible = rescue && post.position.y > -1
      mat.color.setScalar(active ? 1 : .095)
      mat.emissive.set(active ? '#ffa924' : '#000000')
      mat.emissiveIntensity = 1.55
      shine.visible = active
    })
    torch.position.set(local.x, local.y + 2.5, local.z)
    torch.intensity = dark ? w.intensity * 11 : 0
    tiles.forEach(tile => tile.update(w, t, game, local.id))
    tower.root.position.y = tileY(1, w)
    tower.power(finished ? 1.56 : dark ? .04 : lit + .147)
    const height = tileY(1, w)
    bank.position.set(dock.x, height + .046, dock.z)
    bank.scale.setScalar(.95 + Math.sin(t * 4) * .045)
    target.position.copy(bank.position)
    gem.position.set(0, height + .42 + Math.sin(t * 2.5) * .11, dock.z)
    gem.scale.setScalar(local.star ? 1.11 : .7)
    halo.position.copy(gem.position)
    halo.material.opacity = local.star ? .99 : .42
    for (const { o, post } of markers) {
      at(o, post, tileY(tileAt(post), w))
      o.visible = rescue && o.position.y > -2
      o.children[1]!.position.y = .07
      o.children[1]!.visible = w.event === 'twister' && w.age < 26
    }
    crates.forEach((crate, i) => {
      const c = game.crates[i]
      if (!c) { crate.visible = false; return }
      const holder = game.players.find(p => p.id === c.owner)
      if (holder) at(crate, holder, holder.y + 1.641)
      else at(crate, c, floorY(c, w) + .004)
      crate.visible = crate.position.y > -2
      crate.scale.setScalar(holder ? .847 : 1)
    })
    items.forEach((item, index) => item.update(game, w, t, index))
    sea.visible = flood && w.intensity > 0
    sea.position.y = w.water
    sea.material.opacity = .64 * w.intensity
    ripples.forEach((r, i) => {
      r.visible = sea.visible
      if (!r.visible) return
      r.position.y = w.water + .01
      const fade = (t * .45 + i * .59) % 1
      r.scale.setScalar(.38 + fade * 1.52)
      r.material.opacity = .54 * w.intensity * (1 - fade)
    })
    twister.visible = w.event === 'twister' && w.age < 27
    if (twister.visible) {
      at(twister, w.vortex, .031)
      twister.scale.setScalar(.32 + w.intensity * .68)
      twister.rotation.y = -t * 3.6
    }
    whale.visible = w.event === 'whale' && w.age < 27
    if (whale.visible) at(whale, w.ferry, w.age > 26.5 ? -1.5 : .052 * Math.sin(t * 2.6))

    const action = interaction(game, local, w)
    const partner = action.kind === 'pass' ? action.partner : undefined
    path.forEach((spot, i) => {
      spot.visible = !!partner
      if (!partner) return
      const k = .16 + (i + (t * 4 % 1)) * .115
      spot.position.set(local.x + (partner.x - local.x) * k,
        Math.max(local.y, partner.y, w.water) + .14, local.z + (partner.z - local.z) * k)
      spot.scale.setScalar(.72 + k)
    })
    for (const id of players.keys()) if (!game.players.some(p => p.id === id)) remove(id)
    for (const p of game.players) {
      const me = local.id === p.id
      if (players.get(p.id)?.animal !== p.animal) remove(p.id)
      if (!players.has(p.id)) {
        const a = participant(copy, labels, p)
        players.set(p.id, a)
        root.add(a.root)
      }
      players.get(p.id)!.update(me ? local : p, game, w, camera, me, t, dt, partner?.id)
    }
    return fog
  }
  return { root, update, clear }
}

export function frontIsland(copy: Copy, power = .65) {
  const root = new Group()
  root.add(copy('Meadow'))
  const beacon = lighthouse(copy)
  beacon.power(power)
  beacon.root.position.set(2.55, 0, -1.39)
  beacon.root.scale.setScalar(.92)
  root.add(beacon.root)
  return root
}
