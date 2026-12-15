import { expect, it } from 'vitest'
import { checkLive } from '../server/deploy/status.ts'
import { publicLobby, sharedLobby } from '../src/game/partySites'

const head = 'a'.repeat(40)
const old = 'b'.repeat(40)
const vercel = new URL('version.txt', publicLobby).href
const tencent = new URL('version.txt', sharedLobby).href
const health = new URL('healthz', sharedLobby).href

function probe(overrides: Record<string, () => Response> = {}) {
  const reads: string[] = []
  const request: typeof fetch = async (input, init) => {
    const url = String(input)
    reads.push(url)
    if (init?.method && init.method !== 'GET') throw Error('只能读取')
    return overrides[url]?.() ?? new Response(url === health ? 'ok' : head + '\n')
  }
  return { result: checkLive(request), reads }
}

it('只读取公开版本与健康状态，不创建测试房间', async () => {
  const { result, reads } = probe()
  expect((await result).aligned).toBe(true)
  expect(reads).toEqual([
    expect.stringMatching(/^https:\/\/api\.github\.com\/repos\/[^/]+\/[^/]+\/commits\/main$/),
    vercel, tencent, health,
  ])
})

it('任一站落后，或两站都停在上一版，均报告未同步', async () => {
  const behind = () => new Response(old)
  for (const overrides of [{ [vercel]: behind }, { [tencent]: behind }, { [vercel]: behind, [tencent]: behind }]) {
    const report = await probe(overrides).result
    expect(report.aligned).toBe(false)
    expect(report.lines.join(' ')).toContain(old)
  }
})

it('短暂掉线后只重试有问题的入口', async () => {
  let calls = 0
  const { result, reads } = probe({
    [vercel]: () => {
      if (++calls === 1) throw Error('offline')
      return new Response(head)
    },
  })
  expect((await result).aligned).toBe(true)
  expect(reads.filter(url => url === vercel)).toHaveLength(2)
  expect(reads).toHaveLength(5)
})

it('当服务异常时仍列出其他站点的状态，隐藏无效响应正文', async () => {
  const { result, reads } = probe({
    [health]: () => new Response('unavailable', { status: 503 }),
    [vercel]: () => new Response('<html>example</html>'),
    [tencent]: () => { throw Error('unknown') },
  })
  const report = await result
  expect(report.aligned).toBe(false)
  expect(reads.filter(url => url === health)).toHaveLength(1)
  expect(reads.filter(url => url === tencent)).toHaveLength(2)
  expect(report.lines).toContain('GitHub main  ' + head)
  expect(report.lines).toContain('房间服务  HTTP 503')
  expect(report.lines).toContain('腾讯云  连接失败或超时')
  expect(report.lines.join(' ')).not.toMatch(/example|unknown|unavailable/)
})
