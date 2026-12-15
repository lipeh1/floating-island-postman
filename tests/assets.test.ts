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
