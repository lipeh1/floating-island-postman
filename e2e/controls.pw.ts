import { test, expect } from '@playwright/test'

test.use({ viewport: { width: 844, height: 390 }, isMobile: true, hasTouch: true })

test('练习暂停时不重画静止场景，调整尺寸仍能重绘，关闭说明恢复渲染', async ({ page }) => {
  await page.goto('/')
  await page.locator('#practice').tap()
  await expect(page.locator('#pad')).toBeVisible()
  const draws = () => page.locator('#stage').evaluate(async canvas => {
    const gl = (canvas as HTMLCanvasElement).getContext('webgl2')!
    const draw = gl.drawElements
    let count = 0
    const frame = () => new Promise<void>(resolve => requestAnimationFrame(() => resolve()))
    await frame()
    await frame()
    gl.drawElements = (...args) => { count++; draw.apply(gl, args) }
    try {
      for (let i = 0; i < 6; i++) await frame()
      return count
    } finally {
      gl.drawElements = draw
    }
  })
  expect(await draws()).toBeGreaterThan(0)
  await page.locator('#help').tap()
  await expect(page.locator('#manualNote')).toContainText('练习已暂停')
  expect(await draws()).toBe(0)
  const stage = page.locator('#stage')
  const before = await stage.getAttribute('width')
  await page.setViewportSize({ width: 740, height: 360 })
  await expect.poll(() => stage.getAttribute('width')).not.toBe(before)
  expect(await draws()).toBe(0)
  await page.locator('#manual .circle.dismiss').tap()
  await expect(page.locator('#manual')).toBeHidden()
  expect(await draws()).toBeGreaterThan(0)
})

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
