import { createServer } from 'node:http'
import { attachParty } from '../server/rooms.js'

const server = createServer((_req, res) => {
  res.writeHead(426, { 'Content-Type': 'text/plain; charset=utf-8', Upgrade: 'websocket' })
  res.end('请从《浮岛生存派对》首页创建或加入房间。')
})
attachParty(server)
export default server
