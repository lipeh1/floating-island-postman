import { NodeIO } from '@gltf-transform/core'
import { KHRMeshQuantization, KHRMaterialsSpecular } from '@gltf-transform/extensions'
import { dedup, prune, quantize, weld } from '@gltf-transform/functions'
import { validateBytes } from 'gltf-validator'
import { writeFile } from 'node:fs/promises'

const io = new NodeIO().registerExtensions([KHRMeshQuantization, KHRMaterialsSpecular])
const name = process.argv[2] ?? 'island'
if (!['island', 'party'].includes(name)) throw new Error('找不到模型 ' + name)
const model = await io.read('.local/' + name + '.raw.glb')
await model.transform(
  prune(), dedup(), weld(),
  quantize({ quantizePosition: 16, quantizeNormal: 8 }),
)
const bytes = await io.writeBinary(model)
const { issues, info } = await validateBytes(bytes)
console.log({ triangles: info.totalTriangleCount, bytes: bytes.length, errors: issues.numErrors, warnings: issues.numWarnings })
if (issues.numErrors || issues.numWarnings) {
  console.error(issues.messages.slice(0, 4))
  process.exit(1)
}
await writeFile('public/models/' + name + '.glb', bytes)
