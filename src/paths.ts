// 数据中的路径从游戏根目录开始。站点也可以挂在同一 IP 的子目录。
export function gamePath(path = '') {
  return import.meta.env.BASE_URL + path.replace(/^\/+/, '')
}
