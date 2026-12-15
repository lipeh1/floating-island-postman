import { test, expect } from '@playwright/test'

test.use({ viewport: { width: 844, height: 390 }, isMobile: true, hasTouch: true })

test('横屏摇杆只由按住它的手指松开，第二指与动作键互不干扰', async ({ page }) => {
  await page.goto('/')
  await page.locator('#practice').tap()
  const pad = page.locator('#pad')
  await expect(pad).toBeVisible()
  const box = (await pad.boundingBox())!
  const x = box.x + box.width / 2
  const y = box.y + box.height / 2
  const first = { x: x + 24, y, id: 1 }
  const second = { x: x - 24, y, id: 2 }
  const session = await page.context().newCDPSession(page)
  const touch = (type: 'touchStart' | 'touchEnd' | 'touchMove' | 'touchCancel', ...touchPoints: typeof first[]) =>
    session.send('Input.dispatchTouchEvent', { type, touchPoints })
  const knob = () => page.locator('#knob').evaluate(el => el.style.transform)

  await touch('touchStart', first)
  const right = await knob()
  expect(right).not.toBe('')
  await touch('touchStart', first, second)
  await touch('touchEnd', second)
  expect(await knob()).toBe(right)
  const up = { x, y: y - 28, id: 1 }
  await touch('touchMove', up)
  const moved = await knob()
  expect(moved).not.toBe(right)
  expect(moved).not.toBe('')

  const jump = (await page.locator('#jump').boundingBox())!
  const action = { x: jump.x + jump.width / 2, y: jump.y + jump.height / 2, id: 3 }
  await touch('touchStart', up, action)
  await touch('touchEnd', action)
  expect(await knob()).toBe(moved)
  await touch('touchStart', up, second)
  await touch('touchEnd', up)
  expect(await knob()).toBe('')
  await touch('touchEnd')
  await touch('touchStart', first)
  await touch('touchCancel')
  expect(await knob()).toBe('')
})
