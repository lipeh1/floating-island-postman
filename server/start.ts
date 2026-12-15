import { fileURLToPath } from 'node:url'
import { createSite } from './site.js'

const server = createSite(fileURLToPath(new URL('../dist/', import.meta.url)))
const port = Number(process.env.PORT ?? 8080)
const host = process.env.HOST ?? '127.0.0.1'
server.listen(port, host, () => console.log('游戏服务已启动 http://' + host + ':' + port + '/party/'))
