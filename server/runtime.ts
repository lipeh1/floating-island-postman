import { createHash } from 'node:crypto'
import { readFileSync, readdirSync } from 'node:fs'
import { join, relative, sep } from 'node:path'

// 从实际文件计算清单，校验时不把清单里的路径直接交给文件系统。
export function runtimeManifest(app: string) {
  const files: Record<string, string> = {}
  for (const entry of readdirSync(app, { recursive: true, withFileTypes: true })) {
    const path = join(entry.parentPath, entry.name)
    const name = relative(app, path).split(sep).join('/')
    if (entry.isDirectory() || name === 'runtime.json') continue
    if (!entry.isFile()) throw new Error('构建含特殊文件')
    files[name] = createHash('sha256').update(readFileSync(path)).digest('hex')
  }
  return files
}

export function verifyRuntime(app: string) {
  const expected = JSON.parse(readFileSync(join(app, 'runtime.json'), 'utf8'))
  const actual = runtimeManifest(app)
  if (!expected || Object.keys(expected).length !== Object.keys(actual).length ||
    Object.entries(actual).some(([name, hash]) => expected[name] !== hash)) {
    throw new Error('构建文件缺失或内容与清单不一致，请重新构建独立站点')
  }
}
