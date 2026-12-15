import { test, expect, type Page } from '@playwright/test'
import { readFile } from 'node:fs/promises'
import { animals, LENGTH, STEP } from '../src/game/archipelago'
import { advance, lobby, seat, startRound, type World } from '../src/game/party'
import type { Packet } from '../src/game/partyProtocol'

function observe(page: Page) {
  let game: World | undefined
  let high = 0
  page.on('websocket', socket => {
    if (!socket.url().includes('/api/party')) return
    socket.on('framereceived', message => {
      const packet: Packet = JSON.parse(message.payload.toString())
      if (packet.type !== 'state') return
      game = packet.game
      high = Math.max(high, game.players[0]?.y ?? 0)
    })
  })
  return { state: () => game, high: () => high }
}

test('加载派对 GLB，键盘选角、改昵称、练习、退出并往返送信故事', async ({ page }) => {
  const bytes = page.waitForResponse('**/models/party.glb')
  await page.goto('/')
  await expect(page.locator('#create')).toBeVisible()
  expect((await (await bytes).body()).toString('ascii', 0, 4)).toBe('glTF')
  await page.keyboard.press('ArrowRight')
  await expect(page.locator('#animal')).toHaveText('花耳兔')
  await page.locator('#edit').click()
  await page.locator('#nickname').fill('小风<车>')
  await page.keyboard.press('Enter')
  await expect(page.locator('#myName')).toHaveText('小风车')
  await page.locator('#practice').click()
  await expect(page.locator('#timer')).toHaveText(/^[23]/)
  await expect(page.locator('.nametag.self span')).toHaveText('小风车')
  await expect(page.locator('.nametag:not(.self) span')).toContainText('电脑')
  await page.locator('#help').click()
  await expect(page.locator('#manualNote')).toContainText('练习已暂停')
  const clock = await page.locator('#timer').textContent()
  await page.waitForTimeout(1150)
  await expect(page.locator('#timer')).toHaveText(clock!)
  await page.keyboard.press('Escape')
  await page.locator('#exit').click()
  await page.locator('#quit').click()
  await page.locator('#story').click()
  await expect(page).toHaveURL(/\/postman\/?$/)
  await expect(page.locator('#depart')).toBeVisible()
  await page.locator('#backParty').click()
  await expect(page.locator('#create')).toBeVisible()
  await expect(page.locator('#myName')).toHaveText('小风车')
  await page.goto('/?letter=first-light')
  await expect(page).toHaveURL(/\/postman\/?\?letter=first-light/)
  await expect(page.locator('#depart')).toBeVisible()
})

test('横屏触摸两只新伙伴，重试后加载真实模型，刷新保留选角并一起练习', async ({ browser }) => {
  test.setTimeout(65000)
  const page = await browser.newPage({
    viewport: { width: 844, height: 390 }, isMobile: true, hasTouch: true, reducedMotion: 'reduce',
  })
  try {
    await page.route('**/models/kiiroitori.glb', route => route.abort())
    await page.goto('/')
    await expect(page.locator('#loadText')).toContainText('没有载入')
    await page.unroute('**/models/kiiroitori.glb')
    const models = ['rilakkuma', 'kiiroitori'].map(name => page.waitForResponse('**/models/' + name + '.glb'))
    await page.locator('#reload').tap()
    await expect(page.locator('#create')).toBeVisible()
    for (const model of await Promise.all(models)) {
      expect((await model.body()).toString('ascii', 0, 4)).toBe('glTF')
    }
    // 直接触摸场景中的脸，避开下方的选角按钮。
    await page.touchscreen.tap(626, 209)
    await expect(page.locator('#animal')).toHaveText('鼻孔鸡')
    await expect(page.locator('#myName')).toHaveText('啾啾')
    await page.touchscreen.tap(486, 197)
    await expect(page.locator('#animal')).toHaveText('轻松熊')
    await page.setViewportSize({ width: 568, height: 320 })
    await page.reload()
    await expect(page.locator('#animal')).toHaveText('轻松熊')
    await expect(page.locator('#animal')).toBeInViewport({ ratio: .99 })
    await page.locator('#practice').tap()
    await expect(page.locator('.nametag.self')).toHaveAttribute('data-animal', 'rilakkuma')
    await expect(page.locator('.nametag:not(.self)')).toHaveAttribute('data-animal', 'kiiroitori')
    await expect(page.locator('.nametag:not(.self) span')).toContainText('电脑')
  } finally {
    await page.close()
  }
})

test('加载失败可重试，异常房间码停在可修正的输入框', async ({ page }) => {
  await page.route('**/models/party.glb', route => route.abort())
  await page.goto('/')
  await expect(page.locator('#loadText')).toContainText('没有载入')
  await page.unroute('**/models/party.glb')
  await page.locator('#reload').click()
  await page.locator('#join').click()
  await page.locator('#room').fill('NO!')
  await page.keyboard.press('Enter')
  await expect(page.locator('#invalid')).toBeVisible()
  await expect(page.locator('#room')).toBeFocused()
  await page.keyboard.press('Escape')
  await expect(page.locator('#create')).toBeVisible()
})

test('独立浏览器加入邀请，同步移动、跳跃、表情和开局，房主离开后继续玩', async ({ page, browser }) => {
  test.setTimeout(65000)
  const b = await browser.newPage({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true, reducedMotion: 'reduce' })
  const remote = observe(b)
  try {
    await page.goto('/')
    await expect(page.locator('#create')).toBeVisible()
    await page.keyboard.press('ArrowLeft')
    await page.keyboard.press('ArrowLeft')
    await expect(page.locator('#animal')).toHaveText('轻松熊')
    await page.locator('#create').click()
    await expect(page.locator('#start')).toBeVisible()
    const code = await page.locator('#code').innerText()
    expect(code).toMatch(/^[A-HJ-NP-Z2-9]{6}$/)
    await b.goto(page.url())
    await b.locator('#previous').tap()
    await expect(b.locator('#animal')).toHaveText('鼻孔鸡')
    await expect(b.locator('#create')).toContainText(code)
    await b.locator('#create').tap()
    await expect(b.locator('#guest')).toBeVisible()
    await expect(page.locator('#crewCount')).toHaveText('2 / 8')
    await expect.poll(() => remote.state()?.players.map(p => p.animal)).toEqual(['rilakkuma', 'kiiroitori'])
    await expect(page.locator('.nametag:not(.self)')).toHaveAttribute('data-animal', 'kiiroitori')
    await expect(b.locator('.nametag:not(.self)')).toHaveAttribute('data-animal', 'rilakkuma')
    await expect(b.locator('#start')).toBeHidden()
    await b.locator('#emote').tap()
    await b.getByRole('button', { name: /爱心/ }).tap()
    await expect(page.locator('.nametag:not(.self) .reaction')).toBeVisible()
    await page.keyboard.down('KeyW')
    await expect.poll(() => remote.state()?.players[0]?.z).toBeLessThan(.85)
    await page.keyboard.up('KeyW')
    await page.keyboard.press('Space')
    await expect.poll(remote.high).toBeGreaterThan(.6)
    await page.locator('#start').click()
    await expect(b.locator('#timer')).toBeVisible()
    await expect(b.locator('#countdown')).toBeHidden()
    await expect(page.locator('#hazard')).toBeVisible()
    await expect(b.locator('#hazard')).toContainText((await page.locator('#hazard').innerText()).split(' · ')[0]!)
    await page.locator('#exit').click()
    await page.locator('#quit').click()
    await expect.poll(() => remote.state()?.players.length).toBe(1)
    await expect(b.locator('#timer')).toBeVisible()
    await b.locator('#exit').tap()
    await b.locator('#quit').tap()
  } finally {
    await b.close()
  }
})

test('输入房间码加入，屏幕摇杆与跳跃支持同时操作，移交房主', async ({ page, browser }) => {
  test.setTimeout(65000)
  const a = await browser.newPage({ viewport: { width: 320, height: 568 }, isMobile: true, hasTouch: true, reducedMotion: 'reduce' })
  const remote = observe(page)
  try {
    await page.goto('/')
    await a.goto(page.url())
    await a.locator('#create').tap()
    await expect(a.locator('#start')).toBeVisible()
    const code = await a.locator('#code').innerText()
    await page.locator('#join').click()
    await page.locator('#room').fill(code.toLowerCase())
    await page.keyboard.press('Enter')
    await expect(page.locator('#guest')).toBeVisible()
    const pad = await a.locator('#pad').boundingBox()
    const jump = await a.locator('#jump').boundingBox()
    await expect.poll(() => a.locator('#stage').evaluate(el => [el.clientWidth, el.clientHeight])).toEqual([568, 320])
    const stick = { x: pad!.x + pad!.width / 2, y: pad!.y + pad!.height * .82, id: 1 }
    const finger = { x: jump!.x + jump!.width / 2, y: jump!.y + jump!.height / 2, id: 2 }
    const cdp = await a.context().newCDPSession(a)
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [stick] })
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [stick, finger] })
    await expect.poll(() => remote.state()?.players[0]?.x).toBeGreaterThan(.25)
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] })
    await expect.poll(remote.high).toBeGreaterThan(.5)
    await a.setViewportSize({ width: 844, height: 390 })
    for (const id of ['pad', 'jump', 'start', 'invite', 'exit']) await expect(a.locator('#' + id)).toBeInViewport({ ratio: .99 })
    await a.locator('#exit').tap()
    await a.locator('#quit').tap()
    await expect(page.locator('#start')).toBeVisible()
    await expect(page.locator('#crewCount')).toHaveText('1 / 8')
    await page.locator('#exit').click()
    await page.locator('#quit').click()
  } finally {
    await a.close()
  }
})

test('窄屏指明接力队友，触摸传星后连按互动不会重复转交', async ({ browser }) => {
  const page = await browser.newPage({ viewport: { width: 320, height: 568 }, hasTouch: true, isMobile: true })
  const game = lobby()
  seat(game, '小海盐', 'penguin')
  seat(game, '海边的花耳兔桃桃', 'bunny')
  startRound(game)
  game.time = 1
  game.schedule[0] = 'whale'
  game.pickups = []
  Object.assign(game.players[0]!, { star: 1 })
  Object.assign(game.players[1]!, { x: 0, z: -2 })
  let presses = 0
  try {
    await page.routeWebSocket('**/api/party', socket => {
      socket.onMessage(message => {
        const cmd = JSON.parse(message.toString())
        if (cmd.type === 'enter') {
          socket.send(JSON.stringify({ type: 'welcome', id: 1, room: 'ABCDEF', token: 'replay' }))
        } else if (cmd.type === 'input' && cmd.input.use) {
          presses++
          advance(game, new Map([[1, cmd.input]]))
        } else return
        socket.send(JSON.stringify({ type: 'state', host: 1, game }))
      })
    })
    await page.goto('/')
    await page.locator('#create').tap()
    await expect(page.locator('.nametag.receiver')).toContainText('海边的花耳兔桃桃')
    await expect(page.locator('#objective')).toBeVisible()
    await expect(page.locator('#objective')).toContainText('传星')
    await expect(page.locator('#useText')).toHaveText('传星')
    await page.locator('#use').tap()
    await expect(page.locator('#announcement')).toHaveText('传星成功！')
    await expect(page.locator('#announcement')).toBeVisible()
    await expect(page.locator('.nametag.receiver')).toHaveCount(0)
    await page.keyboard.press('e')
    await expect.poll(() => presses).toBe(2)
    expect(game.players.map(p => [p.star, p.passes])).toEqual([[0, 1], [1, 0]])
  } finally {
    await page.close()
  }
})

test('重放八人获救快照，窄屏能保存整队合影并返回首页', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 568 })
  const game = lobby()
  for (let i = 0; i < 8; i++) seat(game, '同伴' + i, animals[i % animals.length]!)
  startRound(game)
  game.time = LENGTH - STEP
  game.total = game.goal
  game.players[0]!.passes = 3
  advance(game, new Map())
  game.players.pop()
  seat(game, '新来的', 'bunny')
  await page.routeWebSocket('**/api/party', socket => {
    socket.onMessage(message => {
      if (JSON.parse(message.toString()).type !== 'enter') return
      socket.send(JSON.stringify({ type: 'welcome', id: 1, room: 'ABCDEF', token: 'replay' }))
      socket.send(JSON.stringify({ type: 'state', host: 1, game }))
    })
  })
  await page.goto('/')
  await page.locator('#create').click()
  await expect(page.locator('#achievements li')).toHaveCount(8)
  await expect(page.locator('#achievements li').first()).toContainText('传星 3')
  await expect(page.locator('#achievements li').last()).toContainText('同伴7')
  await expect(page.locator('#again')).toBeInViewport({ ratio: .99 })
  const file = page.waitForEvent('download')
  await page.locator('#savePhoto').click()
  const bytes = await readFile(await (await file).path())
  expect(bytes.toString('ascii', 1, 4)).toBe('PNG')
  expect([bytes.readUint32BE(16), bytes.readUint32BE(20)]).toEqual([1680, 1220])
  await page.locator('#return').click()
  await expect(page.locator('#create')).toBeVisible()
})
