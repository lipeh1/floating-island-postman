import { readFile } from 'node:fs/promises'
import { NodeIO } from '@gltf-transform/core'
import { KHRMaterialsSpecular, KHRMeshQuantization } from '@gltf-transform/extensions'
import { expect, it } from 'vitest'
import { boxes, envelopePath, letters, modelPath } from '../src/content/mail'
import { views } from '../src/content/views'

async function checkSVG(url: string) {
  const file = await readFile('public' + url, 'utf8')
  if (!/<svg\b/.test(file) || !file.includes('viewBox')) throw new Error('SVG 无效 ' + url)
}

it('所有信件都配有本地邮戳，邮局插画齐全', async () => {
  await Promise.all([envelopePath, '/postage.svg', ...letters.map(l => l.stamp.image)].map(checkSVG))
})

it('缺失的邮戳使检查失败', async () => {
  await expect(checkSVG('/stamps/__missing__.svg')).rejects.toMatchObject({ code: 'ENOENT' })
})

it('三张风景插画各有本地资源', async () => {
  expect(new Set(views.map(view => view.image)).size).toBe(3)
  await Promise.all(views.map(view => checkSVG(view.image)))
})

it('真实模型保留两只邮箱、纸飞机和独立灯光材质', async () => {
  const io = new NodeIO().registerExtensions([KHRMeshQuantization, KHRMaterialsSpecular])
  const root = (await io.read('public' + modelPath)).getRoot()
  const nodes = root.listNodes().filter(node => node.getMesh()).map(node => node.getName())
  expect(nodes).toEqual(expect.arrayContaining([
    ...boxes.map(box => box.node), 'Glider', 'BeaconTower',
    'Skipper', 'LeftWing', 'RightWing', 'CloudWhale', 'Homeward', 'StarGarland',
  ]))
  const materials = root.listMaterials().map(mat => mat.getName())
  expect(materials).toContain('Beacon')
  expect(materials.filter(name => name.startsWith('Window')).length).toBeGreaterThanOrEqual(4)
})

it('派对模型包含独立灯室、手脚、岛屿和事件道具，所有部件保留面色', async () => {
  const { animals } = await import('../src/game/archipelago')
  const { partyModel, companions, guestModels } = await import('../src/content/party')
  const io = new NodeIO().registerExtensions([KHRMeshQuantization, KHRMaterialsSpecular])
  const root = (await io.read('public' + partyModel)).getRoot()
  const meshes = root.listNodes().filter(n => n.getMesh())
  expect(Object.keys(companions)).toEqual(animals)
  for (const [id, path] of Object.entries(guestModels)) {
    const guest = (await io.read('public' + path)).getRoot()
    const parts = guest.listNodes().filter(n => n.getMesh())
    expect(parts.length).toBeGreaterThanOrEqual(5)
    expect(parts.every(node => node.getName().startsWith(id))).toBe(true)
    expect(guest.getAsset().copyright).toContain(id + '-NOTICE.txt')
    expect(await readFile('public/models/' + id + '-NOTICE.txt', 'utf8')).toContain('MIT')
    expect((await readFile('assets/blender/' + id + '.blend')).length).toBeGreaterThan(10000)
    meshes.push(...parts)
  }
  expect(new Set(meshes.map(n => n.getName())).size).toBe(meshes.length)
  expect(meshes.map(n => n.getName())).toEqual(expect.arrayContaining([
    ...animals.flatMap(a => ['', 'Left', 'Right', 'LeftFoot', 'RightFoot'].map(part => a + part)),
    'rilakkumaHead', 'rilakkumaPicnic', 'rilakkumaGleam',
    'Meadow', 'Beacon', 'Lantern', 'Tile0', 'Tile1', 'Tile2', 'Outcrop', 'Anchor', 'Crate',
    'Spark', 'Heart', 'Bolt', 'Cog', 'Twister', 'Drop', 'Ferry', 'Gull', 'Balloon', 'Wick', 'Sconce', 'Lifeboat',
    'Crown', 'SunGate', 'SkyGate', 'InkPail', 'WindPad', 'RaceFlag',
  ]))
  expect(meshes.every(n => n.getMesh()!.listPrimitives().every(p => p.getAttribute('COLOR_0')))).toBe(true)
  expect((await readFile('assets/blender/party.blend')).length).toBeGreaterThan(10000)
})

it('每个玩法都有独立图标', async () => {
  const { modes } = await import('../src/game/contests')
  await Promise.all(modes.map(mode => checkSVG('/party/' + mode + '.svg')))
})
