import type { Album } from './game/album'

// 局域网 HTTP 等环境可能没有 Web Locks。读写事务会顺序执行，同步领取放在事务内，
// 仍以手册为唯一存档，避免两处数据不一致。
function claimInTransaction(album: Album) {
  return new Promise<boolean>((resolve, reject) => {
    const open = indexedDB.open('postman-claims', 1)
    open.onupgradeneeded = () => open.result.createObjectStore('claims')
    open.onerror = () => reject(open.error)
    open.onblocked = () => {
      open.onsuccess = () => open.result.close()
      reject(new Error('无法打开邮戳事务'))
    }
    open.onsuccess = () => {
      const db = open.result
      try {
        const tx = db.transaction('claims', 'readwrite')
        const request = tx.objectStore('claims').get(album.key)
        request.onsuccess = () => resolve(album.registerStamp())
        tx.onabort = () => reject(tx.error)
      } catch (error) {
        reject(error)
      } finally {
        db.close()
      }
    }
  })
}

export async function claimStamp(album: Album) {
  if (album.hasStamp) return false
  try {
    if (navigator.locks) return await navigator.locks.request(album.key, () => album.registerStamp())
  } catch { /* 部分嵌入环境不允许申请锁，继续尝试事务。 */ }
  try {
    return await claimInTransaction(album)
  } catch {
    // 禁用持久化的浏览器仍能在本页完成投递，内存中的领取状态继续生效。
    return album.registerStamp()
  }
}
