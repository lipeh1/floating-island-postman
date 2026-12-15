import { expect, test } from '@playwright/test'

test('读取真实 GLB 并用键盘飞行、错投、改投', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'no-preference' })
  const model = page.waitForResponse('**/models/island.glb')
  await page.goto('/postman/')
  expect((await (await model).body()).toString('ascii', 0, 4)).toBe('glTF')
  await expect(page.locator('#depart')).toBeVisible()
  await page.keyboard.press('Tab')
  await expect(page.locator('#depart')).toBeFocused()
  await page.keyboard.press('Enter')
  await expect(page.locator('#skip')).toBeFocused()
  await page.keyboard.press('ArrowLeft')
  await page.keyboard.press('Space')
  await expect(page.locator('#tide')).toBeFocused()
  await page.keyboard.press('Enter')
  await expect(page.locator('#hint')).toContainText('五角星')
  await expect(page.locator('#stamp')).toBeHidden()
  await page.keyboard.press('ArrowRight')
  await page.keyboard.press('Enter')
  await expect(page.locator('body')).toHaveAttribute('data-screen', 'lighting')
  await expect(page.locator('#reward')).toHaveText('获得邮戳 · 灯塔之光')
  await expect(page.locator('#stamp')).toBeVisible()
})

test('点灯时跳过数秒渲染，恢复首帧即显示已获得的邮戳', async ({ page }) => {
  await page.clock.install()
  await page.goto('/postman/')
  await page.locator('#depart').click()
  await expect(page.locator('#star')).toBeVisible()
  await page.emulateMedia({ reducedMotion: 'no-preference' })
  await page.locator('#star').click()
  await page.clock.fastForward(100)
  await expect(page.locator('body')).toHaveAttribute('data-screen', 'lighting')
  // 模拟低帧率或从后台切回页面，跳过中间帧但保留真实的点灯与结算逻辑。
  await page.clock.fastForward(6000)
  expect(await page.locator('#stamp').isVisible()).toBe(true)
  await expect(page.locator('#reward')).toHaveText('获得邮戳 · 灯塔之光')
})

test('屏幕拾取与键盘同时送达只盖一次章，重玩保留邮戳', async ({ page }) => {
  await page.goto('/postman/')
  await page.locator('#depart').click()
  await expect(page.locator('#choosing')).toBeVisible()
  await page.mouse.click(440, 433)
  await expect(page.locator('#hint')).toContainText('信还在')
  await Promise.all([
    page.mouse.dblclick(841, 420),
    page.keyboard.press('2'),
    page.locator('#star').dispatchEvent('click'),
  ])
  await expect(page.locator('#reward')).toContainText('获得邮戳')
  await expect(page.locator('#stamp:visible')).toHaveCount(1)
  await page.locator('#again').click()
  await page.locator('#depart').click()
  await page.locator('#star').click()
  await expect(page.locator('#reward')).toContainText('已收集邮戳')
})

test('模型加载失败后能原地重试', async ({ page }) => {
  await page.route('**/models/island.glb', route => route.abort(), { times: 1 })
  await page.goto('/postman/')
  await expect(page.locator('#status')).toContainText('重试')
  await page.locator('#retry').click()
  await expect(page.locator('#depart')).toBeVisible()
})

test('跳过飞行后的同一帧使用投递镜头拾取', async ({ page }) => {
  await page.goto('/postman/')
  await expect(page.locator('#depart')).toBeVisible()
  await page.evaluate(() => {
    document.getElementById('depart')!.click()
    const canvas = document.getElementById('world')!
    for (const type of ['pointerdown', 'pointerup']) {
      canvas.dispatchEvent(new PointerEvent(type, { clientX: 440, clientY: 433, isPrimary: true, button: 0 }))
    }
  })
  await expect(page.locator('#hint')).toContainText('五角星')
  await page.locator('#star').click()
  await expect(page.locator('#again')).toBeVisible()
  await page.evaluate(() => {
    for (const id of ['again', 'depart', 'star']) document.getElementById(id)!.click()
  })
  await expect(page.locator('#reward')).toBeVisible()
  await expect(page.locator('#reward')).toContainText('已收集邮戳')
})

test.describe('窄屏触摸', () => {
  test.use({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true })
  test('减少动态效果，点击岛上的两只邮箱', async ({ page }) => {
    await page.goto('/postman/')
    await page.locator('#depart').tap()
    await expect(page.locator('#flying')).toBeHidden()
    await expect(page.locator('#tide')).toBeInViewport({ ratio: 1 })
    await expect(page.locator('#star')).toBeInViewport({ ratio: 1 })
    await page.touchscreen.tap(194, 322)
    await expect(page.locator('#hint')).toContainText('五角星')
    await page.touchscreen.tap(194, 518)
    await expect(page.locator('#reward')).toContainText('获得邮戳')
    await expect(page.locator('#again')).toBeInViewport({ ratio: 1 })
  })
})
