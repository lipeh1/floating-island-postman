import { cp, copyFile, mkdir, readdir, readFile, writeFile } from 'node:fs/promises'
import { promisify } from 'node:util'
import { brotliCompress } from 'node:zlib'
import { runtimeManifest } from '../.local/host/server/runtime.js'

const root = '.local/host/'
await mkdir(root + 'node_modules', { recursive: true })
await writeFile(root + 'package.json', JSON.stringify({ type: 'module', private: true }))
await copyFile('LICENSE', root + 'LICENSE')
// 镜像不在服务器上下载依赖，只携带锁文件对应的 WebSocket 运行库及许可。
await cp('node_modules/ws', root + 'node_modules/ws', { recursive: true })

// GLB 保留原文件。预压缩只做一次，避免多位玩家同时进房时占用模拟线程。
const compress = promisify(brotliCompress)
const folder = root + 'dist/models/'
const models = (await readdir(folder)).filter(file => file.endsWith('.glb'))
await Promise.all(models.map(async file => {
  const bytes = await readFile(folder + file)
  const compressed = await compress(bytes)
  await writeFile(folder + file + '.br', compressed)
  console.log(file, bytes.length, '→', compressed.length, 'bytes')
}))

// 清单随运行包发布，放在对外提供的 dist 之外。
await writeFile(root + 'runtime.json', JSON.stringify(runtimeManifest(root)) + '\n')
