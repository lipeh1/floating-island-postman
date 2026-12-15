import { cp, copyFile, mkdir, writeFile } from 'node:fs/promises'

const root = '.local/host/'
await mkdir(root + 'node_modules', { recursive: true })
await writeFile(root + 'package.json', JSON.stringify({ type: 'module', private: true }))
await copyFile('LICENSE', root + 'LICENSE')
// 镜像不在服务器上下载依赖，只携带锁文件对应的 WebSocket 运行库及许可。
await cp('node_modules/ws', root + 'node_modules/ws', { recursive: true })
