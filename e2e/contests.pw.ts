import { expect, test, type Page } from '@playwright/test'
import type { World } from '../src/game/party'
import type { Packet } from '../src/game/partyProtocol'

function stream(page: Page) {
  let latest: World | undefined
  page.on('websocket', socket => {
    if (!socket.url().endsWith('/api/party')) return
    socket.on('framereceived', message => {
      const packet: Packet = JSON.parse(message.payload.toString())
      if (packet.type === 'state') latest = packet.game
    })
  })
  return () => latest
}

test('键盘切换玩法，三种竞赛各自显示目标和技能，练习带三位电脑对手', async ({ page }) => {
  test.setTimeout(90000)
  await page.goto('/')
  for (const [mode, name, skill, goal] of [
    ['crown', '皇冠追逐', '追击', '持冠'],
    ['paint', '彩岛争夺', '泼彩', '染色'],
    ['race', '云环竞速', '疾风', '穿环'],
  ] as const) {
    const pick = page.locator('#homeModes [data-mode=' + mode + ']')
    await pick.press('Enter')
    await expect(pick).toHaveAttribute('aria-pressed', 'true')
    await expect(page.locator('#goal')).toContainText(goal)
    await page.locator('#practice').click()
    await expect(page.locator('#wave')).toHaveText(name)
    await expect(page.locator('#scoreStar')).toBeHidden()
    await expect(page.locator('#scoreIcon')).toHaveAttribute('src', '/party/' + mode + '.svg')
    await expect(page.locator('#useText')).toHaveText(skill)
    await expect(page.locator('.nametag:not(.self) span')).toHaveText([/电脑/, /电脑/, /电脑/])
    await expect(page.locator('#countdown')).toBeHidden()
    if (mode === 'crown') await expect(page.locator('.nametag.holder')).toHaveCount(1)
    if (mode === 'race') await expect(page.locator('.gate-badge')).toHaveText('1')
    await page.keyboard.press('KeyE')
    await expect(page.locator('#useText')).toHaveText(/\d+s/)
    await page.keyboard.press('Escape')
    await expect(page.locator('#confirmExit')).toBeVisible()
    await page.locator('#quit').click()
  }
})

test('小屏横握四种玩法均能点击，转屏后不丢失选角和房间', async ({ browser }) => {
  test.setTimeout(60000)
  const page = await browser.newPage({ hasTouch: true, isMobile: true, reducedMotion: 'reduce',
    viewport: { width: 320, height: 568 } })
  try {
    await page.goto('/')
    await page.locator('#next').tap()
    for (const [width, height] of [[320, 568], [568, 320], [390, 844], [844, 390]] as const) {
      await page.setViewportSize({ width, height })
      await expect.poll(() => page.locator('#stage').evaluate(el => el.clientWidth > el.clientHeight)).toBe(true)
      for (const pick of await page.locator('#homeModes button').all()) {
        await expect(pick).toBeInViewport({ ratio: .99 })
        await pick.tap()
        await expect(pick).toHaveAttribute('aria-pressed', 'true')
      }
      for (const id of ['practice', 'join', 'story', 'create', 'edit', 'next', 'previous', 'help']) {
        await expect(page.locator('#' + id)).toBeInViewport({ ratio: .99 })
      }
      await expect(page.locator('#myName')).toHaveText('桃桃')
    }
    await page.locator('#create').tap()
    await expect(page.locator('#roomName')).toHaveText('云环竞速')
    const code = await page.locator('#code').innerText()
    await page.setViewportSize({ width: 320, height: 568 })
    await page.locator('#roomMode').tap()
    for (const pick of await page.locator('#modeList button').all()) await expect(pick).toBeInViewport({ ratio: .99 })
    await page.locator('#modeList [data-mode=crown]').tap()
    await expect(page.locator('#roomName')).toHaveText('皇冠追逐')
    await expect(page.locator('#code')).toHaveText(code)
    await page.locator('#start').tap()
    await expect(page.locator('#timer')).toHaveText(/1∶/)
    await page.locator('#exit').tap()
    await page.locator('#quit').tap()
  } finally {
    await page.close()
  }
})

test('两端跟随房主从竞速切换到彩岛，触摸泼彩按房间快照同步计分', async ({ page, browser }) => {
  test.setTimeout(65000)
  const guest = await browser.newPage({
    viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true, reducedMotion: 'reduce',
  })
  const hostView = stream(page)
  const guestView = stream(guest)
  try {
    await page.goto('/')
    await page.locator('#homeModes [data-mode=race]').click()
    await page.locator('#create').click()
    await expect(page.locator('#start')).toBeVisible()
    await guest.goto(page.url())
    await guest.locator('#create').tap()
    await expect(guest.locator('#roomName')).toHaveText('云环竞速')
    await expect(guest.locator('#roomMode')).toBeDisabled()
    await page.locator('#roomMode').click()
    await page.locator('#modeList [data-mode=paint]').click()
    await expect(guest.locator('#roomName')).toHaveText('彩岛争夺')
    await page.locator('#start').click()
    await expect(guest.locator('#wave')).toHaveText('彩岛争夺')
    await expect(guest.locator('#countdown')).toBeHidden()
    await guest.locator('#use').tap()
    await expect.poll(() => hostView()?.contest.tiles.filter(n => n === 2).length).toBe(6)
    await expect.poll(() => guestView()?.players[1]?.score).toBeGreaterThan(0)
    expect(hostView()?.contest.tiles).toEqual(guestView()?.contest.tiles)
    await expect(guest.locator('#condition')).toContainText('6 格')
    await expect(guest.locator('#score')).not.toHaveText('0 分')
    await expect(guest.locator('#hazard')).toHaveText('第 1 / 2 名')
    await guest.locator('#exit').tap()
    await guest.locator('#quit').tap()
    await expect.poll(() => hostView()?.contest.tiles.includes(2)).toBe(false)
  } finally {
    await guest.close()
  }
})

test('完整联机追逐，累计三十秒后两端统一结算，换玩法留在原房间', async ({ page, browser }) => {
  test.setTimeout(110000)
  const guest = await browser.newPage({
    viewport: { width: 320, height: 568 }, isMobile: true, hasTouch: true, reducedMotion: 'reduce',
  })
  const remote = stream(guest)
  try {
    await page.goto('/')
    await page.locator('#homeModes [data-mode=crown]').click()
    await page.locator('#create').click()
    await expect(page.locator('#start')).toBeVisible()
    const link = page.url()
    await guest.goto(link)
    await guest.locator('#create').tap()
    await expect(page.locator('#crewCount')).toHaveText('2 / 8')
    await page.locator('#start').click()
    await expect(page.locator('#wave')).toHaveText('皇冠追逐')
    await expect(page.locator('#countdown')).toBeHidden()
    await page.keyboard.down('w')
    await expect.poll(() => remote()?.contest.owner, { intervals: [40, 50, 70] }).toBe(1)
    await page.keyboard.up('w')
    await expect(page.locator('.nametag.self.holder')).toBeVisible()
    await expect(guest.locator('#resultTitle')).toHaveText('第 2 名', { timeout: 50000 })
    await expect(page.locator('#resultTitle')).toHaveText('你赢了！')
    await expect(guest.locator('#achievements li')).toHaveCount(2)
    await expect(guest.locator('#achievements li').first()).toContainText('30.00 秒')
    await expect(guest.locator('#return')).toBeInViewport({ ratio: .99 })
    await expect(guest.locator('#another')).toBeHidden()
    await expect(page.locator('#savePhoto')).toBeHidden()
    // 冠军主动离开后用相同的默认昵称重新入座，不能冒领刚才的成绩。
    await page.locator('#return').click()
    await expect(guest.locator('#another')).toBeVisible()
    await page.goto(link)
    await page.locator('#create').click()
    await expect(page.locator('#resultTitle')).toHaveText('本局结束')
    await expect(page.locator('#achievements li.mine')).toHaveCount(0)
    await expect(page.locator('#achievements li').first()).toContainText('30.00 秒')
    await guest.locator('#another').tap()
    await guest.locator('#modeList [data-mode=race]').tap()
    await expect(page.locator('#roomName')).toHaveText('云环竞速')
    expect(page.url()).toBe(link)
    await guest.locator('#start').tap()
    await expect(guest.locator('.gate-badge')).toHaveText('1')
    await expect(guest.locator('#score')).toHaveText('0/16环')
    expect(remote()?.round).toBe(2)
  } finally {
    await guest.close()
  }
})
