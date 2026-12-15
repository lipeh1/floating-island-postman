// 只把两个正式入口接在一起。自行部署的副本、本机和 PR 预览继续使用各自的房间。
export const publicLobby = 'https://floating-island-postman.vercel.app'
export const sharedLobby = 'https://43.142.185.77/party/'

export function roomService(origin: string, base: string) {
  const lobby = origin === publicLobby && base === '/' ? new URL(sharedLobby) : new URL(base, origin)
  const socket = new URL('api/party', lobby)
  socket.protocol = lobby.protocol === 'https:' ? 'wss:' : 'ws:'
  return {
    socket,
    // 其他根路径部署仍可能使用有时长限制的函数，包括自定义域名上的预览。
    renew: base === '/' && lobby.href !== sharedLobby,
    invite(code: string) {
      const link = new URL(lobby)
      link.searchParams.set('room', code)
      return link.href
    },
  }
}

export function roomOriginAllowed(origin: string, host: string | undefined, path: string) {
  try {
    const source = new URL(origin)
    if (source.origin !== origin || !['https:', 'http:'].includes(source.protocol)) return false
    if (source.host === host) return true
    const server = new URL('api/party', sharedLobby)
    return origin === publicLobby && host === server.host && path === server.pathname
  } catch {
    return false
  }
}
