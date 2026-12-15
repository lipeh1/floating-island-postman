import type { View } from '../content/views'
import { islandView, type Frame } from './flight'

export function albumView(aspect: number, view: View, angle: number, print = false, height = 1000): Frame {
  const tall = aspect <= .97
  const stars = view.id === 'stars'
  const short = !tall && height < 640
  const size = print ? 16.8 : Math.max(tall ? 22.7 : short ? 20.4 : 17.25, (tall ? 15.2 : 23) / aspect)
  const u = print ? .5 : tall ? .5 : .666
  return {
    ...islandView(aspect, tall, true), size,
    u: u + (stars ? 0 : 1.54 / (size * aspect)) + angle * (print ? .069 : tall ? .26 : .15),
    v: print ? .484 : tall ? .305 : short ? .343 : .397,
    y: stars ? 1.55 : 1.4,
    azimuth: (stars ? -.46 : .39) - angle * .85, elevation: stars ? .207 : .193,
  }
}

export function printCard(photo: HTMLCanvasElement, view: View, stamp: HTMLImageElement) {
  const sheet = document.createElement('canvas')
  sheet.width = 1680
  sheet.height = 1170
  const c = sheet.getContext('2d')!
  c.fillStyle = '#fff3d9'
  c.fillRect(0, 0, 1680, 1170)
  for (let i = -12; i < 1730; i += 60) {
    c.fillStyle = i % 120 === -12 || i % 120 === 108 ? '#ce4d37' : '#26527a'
    c.beginPath()
    c.moveTo(i, 0)
    c.lineTo(i + 34, 0)
    c.lineTo(i + 21, 16)
    c.lineTo(i - 13, 16)
    c.fill()
  }
  c.drawImage(photo, 40, 43, 1600, 1000)
  c.fillStyle = '#203b5c'
  c.font = 'bold 54px "Songti SC", SimSun, serif'
  c.fillText(view.name, 50, 1121)
  c.font = '36px KaiTi, "Kaiti SC", serif'
  c.fillText(view.note, 339, 1118)
  c.fillStyle = '#8e5e3b'
  c.font = 'bold 26px Georgia, serif'
  c.fillText('FLOATING ISLAND POSTMAN', 948, 1118)
  c.save()
  c.translate(1485, 987)
  c.rotate(.31)
  c.fillStyle = '#fff3d9'
  c.beginPath()
  c.arc(0, 0, 144, 0, 2 * Math.PI)
  c.fill()
  c.drawImage(stamp, -141, -141, 282, 282)
  c.restore()
  return sheet
}
