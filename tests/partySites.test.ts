import { expect, it } from 'vitest'
import { publicLobby, roomOriginAllowed, roomService, sharedLobby } from '../src/game/partySites'

it('两个正式页面使用同一个常驻房间，邀请不含页面上的其他参数', () => {
  const host = new URL(sharedLobby)
  const clients = [roomService(publicLobby, '/'), roomService(host.origin, host.pathname)]
  for (const client of clients) {
    expect(client.socket.href).toBe('wss://' + host.host + '/party/api/party')
    expect(client.renew).toBe(false)
    expect(client.invite('A23BCD')).toBe(sharedLobby + '?room=A23BCD')
  }
})

it('预览、开发和其他自建站不会误入公开房间', () => {
  expect(roomService('http://localhost:5173', '/').socket.href).toBe('ws://localhost:5173/api/party')
  const own = roomService('https://example.org', '/party/')
  expect(own.invite('A23BCD')).toBe('https://example.org/party/?room=A23BCD')
  expect(own.socket.href).toBe('wss://example.org/party/api/party')
  const preview = roomService('https://feature-preview.vercel.app', '/')
  expect(preview.socket.host).toBe('feature-preview.vercel.app')
  expect(preview.renew).toBe(true)
})

it('仅在指定的游戏服务上允许已知的正式跨站入口', () => {
  const { host, origin } = new URL(sharedLobby)
  const path = '/party/api/party'
  for (const from of [publicLobby, origin]) expect(roomOriginAllowed(from, host, path)).toBe(true)
  for (const from of ['null', 'file://', 'https://preview.vercel.app', publicLobby + '.example.org',
    publicLobby + ':9001', publicLobby.replace('https:', 'http:'), publicLobby + '/party/']) {
    expect(roomOriginAllowed(from, host, path)).toBe(false)
  }
  expect(roomOriginAllowed(publicLobby, 'localhost:5173', path)).toBe(false)
  expect(roomOriginAllowed(publicLobby, host, '/api/party')).toBe(false)
})
