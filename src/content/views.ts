export const views = [
  {
    id: 'whale', name: '云海鲸歌', image: '/views/whale.svg',
    note: '它朝我喷了一朵小小的云。', color: 0x79ffeb,
  },
  {
    id: 'sail', name: '雾中归帆', image: '/views/sail.svg',
    note: '听，雾里响起了船头的铃铛。', color: 0xffbc73,
  },
  {
    id: 'stars', name: '星雨来信', image: '/views/stars.svg',
    note: '也许每一颗流星，都是一封信。', color: 0xffda69,
  },
] as const

export type ViewId = typeof views[number]['id']
export type View = typeof views[number]
