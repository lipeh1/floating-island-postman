import { pathToFileURL } from 'node:url'
import { publicLobby, sharedLobby } from '../../src/game/partySites.ts'

const main = 'https://api.github.com/repos/lipeh1/floating-island-postman/commits/main'
const sha = /^[0-9a-f]{40}$/

export async function checkLive(request: typeof fetch = fetch) {
  const checks = [
    { name: 'GitHub main', url: new URL(main), format: sha },
    { name: 'Vercel', url: new URL('version.txt', publicLobby), format: sha },
    { name: '腾讯云', url: new URL('version.txt', sharedLobby), format: sha },
    { name: '房间服务', url: new URL('healthz', sharedLobby), format: /^ok$/ },
  ]
  const results = await Promise.all(checks.map(async ({ name, url, format }) => {
    try {
      const read = () => request(url, {
        headers: { Accept: url.href === main ? 'application/vnd.github.sha' : 'text/plain' },
        redirect: 'error', cache: 'no-store', signal: AbortSignal.timeout(10000),
      })
      // 仅在连接异常时重试一次，不重复请求已明确返回错误状态的站点。
      const res = await read().catch(read)
      if (!res.ok) return { name, error: 'HTTP ' + res.status }
      // 只展示经过校验的版本号和健康状态，避免把网关的错误页原样写进日志。
      const value = (await res.text()).trim()
      return format.test(value) ? { name, value } : { name, error: '返回内容不符合预期' }
    } catch {
      return { name, error: '连接失败或超时' }
    }
  }))
  const lines = results.map(r => r.name + '  ' + (r.value ?? r.error))
  const failed = results.some(r => r.error)
  const [github, vercel, tencent] = results
  const aligned = !failed && github?.value === vercel?.value && github?.value === tencent?.value
  lines.push(failed ? '检查未完成，请查看上方异常。' : aligned
    ? '两个入口已同步到 main，房间服务正常。'
    : '版本尚未对齐，请检查构建进度和在线房间。')
  return { aligned, lines }
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const result = await checkLive()
  console.log(result.lines.join('\n'))
  if (!result.aligned) process.exitCode = 1
}
