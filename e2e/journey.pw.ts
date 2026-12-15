import { readFile } from 'node:fs/promises'
import { test, expect } from '@playwright/test'

test('同一站点的两页同时投信只领一枚邮戳，各自拍照后手册同步且刷新不丢失', async ({ page, context }) => {
  test.setTimeout(65000)
  const other = await context.newPage()
  const pages = [page, other]
  await Promise.all(pages.map(async tab => {
    await tab.goto('/postman/')
    await tab.locator('#depart').click()
    await expect(tab.locator('#star')).toBeVisible()
  }))
  await Promise.all(pages.map(tab => tab.locator('#star').dispatchEvent('click')))
  await Promise.all(pages.map(tab => expect(tab.locator('#openBook')).toBeVisible()))
  const rewards = await Promise.all(pages.map(tab => tab.locator('#reward').textContent()))
  expect(rewards.sort()).toEqual(['已收集邮戳 · 灯塔之光', '获得邮戳 · 灯塔之光'])
  await Promise.all(pages.map(async (tab, i) => {
    await tab.locator('#openBook').click()
    await tab.locator('#pages button').nth(i).click()
    for (let j = 0; j < 3; j++) await tab.keyboard.press(i === 1 ? 'ArrowLeft' : 'ArrowRight')
  }))
  await Promise.all(pages.map(tab => tab.locator('#shoot').dispatchEvent('click')))
  for (const tab of pages) await expect(tab.locator('#total')).toHaveText('2 / 3')
  await other.close()
  await page.reload()
  await page.locator('#book').click()
  await expect(page.locator('#total')).toHaveText('2 / 3')
  await expect(page.locator('#bookStamp')).toBeVisible()
  await expect(page.locator('#pages button.taken')).toHaveCount(2)
})

test('鼠标拖动信封，投错后再拖，重新打开页面不再发同一枚章', async ({ page }) => {
  await page.goto('/postman/')
  await page.locator('#depart').click()
  const drag = async (x: number) => {
    const box = (await page.locator('#dragMail').boundingBox())!
    await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2)
    await page.mouse.down()
    await page.mouse.move(x, 428, { steps: 5 })
    await page.mouse.up()
  }
  await drag(440)
  await expect(page.locator('#hint')).toContainText('五角星')
  await drag(841)
  await expect(page.locator('#reward')).toHaveText('获得邮戳 · 灯塔之光')
  await page.reload()
  await page.locator('#depart').click()
  await page.keyboard.press('2')
  await expect(page.locator('#reward')).toHaveText('已收集邮戳 · 灯塔之光')
})

test('没有 Web Locks 时也能串行领取，已打开的手册可看到另一页盖的章', async ({ page, context }) => {
  test.setTimeout(60000)
  await context.addInitScript(() => Object.defineProperty(navigator, 'locks', { value: undefined }))
  const second = await context.newPage()
  await Promise.all([page.goto('/postman/'), second.goto('/postman/')])
  await page.locator('#book').click()
  await expect(page.locator('#bookStamp')).toBeHidden()
  await second.locator('#depart').click()
  await second.locator('#star').click()
  await expect(second.locator('#reward')).toContainText('获得邮戳')
  await expect(page.locator('#bookStamp')).toBeVisible()
  await page.locator('#closeBook').click()
  await page.locator('#depart').click()
  await page.locator('#star').click()
  await expect(page.locator('#reward')).toContainText('已收集邮戳')
})

test('浏览器禁止持久化也可以完成本页投递和重玩', async ({ page }) => {
  await page.addInitScript(() => {
    const denied = () => { throw new DOMException('disabled', 'SecurityError') }
    Object.defineProperty(window, 'localStorage', { get: denied })
    Object.defineProperty(window, 'indexedDB', { get: denied })
    Object.defineProperty(navigator, 'locks', { value: undefined })
  })
  await page.goto('/postman/')
  await page.locator('#depart').click()
  await page.locator('#star').click()
  await expect(page.locator('#reward')).toContainText('获得邮戳')
  await page.locator('#again').click()
  await page.locator('#depart').click()
  await page.locator('#star').click()
  await expect(page.locator('#reward')).toContainText('已收集邮戳')
})

test('正常飞行，操纵纸飞机通过第一道光环并把收藏带进手册', async ({ page }) => {
  test.setTimeout(100000)
  // 飞行每帧最多推进 0.25 秒，到第一道环至少要绘制 27 帧。缩小软件渲染的画布，保留真实输入与飞行。
  await page.setViewportSize({ width: 800, height: 500 })
  await page.emulateMedia({ reducedMotion: 'no-preference' })
  await page.goto('/postman/')
  await page.locator('#depart').click()
  await expect(page.locator('#skip')).toBeVisible()
  await page.locator('#world').hover({ position: { x: 264, y: 320 } })
  await expect(page.locator('#flightCards').getByAltText('云海鲸歌')).toHaveClass(/\bfound\b/, { timeout: 60000 })
  await expect(page.locator('#flightCards .found')).toHaveCount(1)
  await page.locator('#skip').click()
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await page.locator('#star').click()
  await page.locator('#openBook').click()
  await expect(page.locator('#total')).toHaveText('1 / 3')
  await expect(page.locator('#pages button').first()).toHaveAttribute('aria-label', '云海鲸歌，已收藏')
  await expect(page.locator('#bonus')).toBeHidden()
})

test('无需飞行就能用键盘补拍、拆回信、保存带邮戳的明信片', async ({ page }) => {
  const errors: string[] = []
  page.on('pageerror', error => errors.push(error.message))
  await page.goto('/postman/')
  await page.locator('#book').click()
  await expect(page.locator('#save')).toBeHidden()
  await expect(page.locator('#shoot')).toBeHidden()
  await page.keyboard.press('Escape')
  await page.locator('#depart').click()
  await page.locator('#star').click()
  await page.locator('#openBook').click()
  await page.locator('#shoot').click()
  await expect(page.locator('#total')).toHaveText('0 / 3')
  await expect(page.locator('#note')).toContainText('还差一点')
  for (let i = 0; i < 3; i++) {
    await page.locator('#pages button').nth(i).click()
    for (let j = 0; j < 3; j++) await page.keyboard.press(i === 1 ? 'ArrowLeft' : 'ArrowRight')
    await page.keyboard.press('Space')
    await expect(page.locator('#total')).toHaveText((i + 1) + ' / 3')
  }
  await page.locator('#bonus').click()
  await expect(page.locator('#epilogue')).toContainText('我到家啦')
  await page.keyboard.press('Escape')
  await expect(page.locator('#afterword')).toBeHidden()
  await expect(page.locator('#album')).toBeVisible()
  const [download] = await Promise.all([page.waitForEvent('download'), page.locator('#save').click()])
  expect(download.suggestedFilename()).toBe('浮岛邮差-星雨来信.png')
  const file = await readFile(await download.path())
  expect(file.toString('ascii', 1, 4)).toBe('PNG')
  expect([file.readUInt32BE(16), file.readUInt32BE(20)]).toEqual([1680, 1170])
  await page.reload()
  await page.locator('#book').click()
  await expect(page.locator('#total')).toHaveText('3 / 3')
  await expect(page.locator('#bonus')).toBeVisible()
  await expect(page.locator('#save')).toBeVisible()
  expect(errors).toEqual([])
})

test.describe('窄屏手册与投递', () => {
  test.use({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true })
  test('拖放、手指转动取景、音效设置、横屏布局', async ({ page, context }) => {
    const session = await context.newCDPSession(page)
    async function swipe(x: number, y: number, endX: number, endY: number) {
      await session.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x, y }] })
      for (let i = 1; i <= 6; i++) {
        await session.send('Input.dispatchTouchEvent', {
          type: 'touchMove', touchPoints: [{ x: x + (endX - x) * i / 6, y: y + (endY - y) * i / 6 }],
        })
      }
      await session.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] })
    }
    await page.goto('/postman/')
    await page.locator('#sound').tap()
    await page.locator('#depart').tap()
    const mail = (await page.locator('#dragMail').boundingBox())!
    await swipe(mail.x + mail.width / 2, mail.y + mail.height / 2, 194, 518)
    await page.locator('#openBook').tap()
    await swipe(194, 304, 194, 449)
    await expect(page.locator('#album')).toHaveClass(/aligned/)
    await page.locator('#shoot').tap()
    await expect(page.locator('#total')).toHaveText('1 / 3')
    await page.setViewportSize({ width: 844, height: 390 })
    await page.locator('#pages button').nth(1).tap()
    for (const id of ['left', 'right', 'shoot', 'closeBook', 'pages']) {
      await expect(page.locator('#' + id)).toBeInViewport({ ratio: .99 })
    }
    await page.reload()
    await expect(page.locator('#sound')).toHaveAttribute('aria-pressed', 'false')
    await page.locator('#book').tap()
    await expect(page.locator('#total')).toHaveText('1 / 3')
  })
})
