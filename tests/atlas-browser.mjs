import { chromium } from 'playwright-core'
import assert from 'node:assert/strict'
const url = process.argv[2] || new URL('../offline/index.html', import.meta.url).href
const browser = await chromium.launch({ channel: 'chrome' }),
  fail = [],
  network = []
try {
  const p = await browser.newPage({ viewport: { width: 1280, height: 900 } })
  p.on('pageerror', (e) => fail.push([p.url(), e.message]))
  p.on('console', (e) => {
    if (e.type() === 'error') fail.push([p.url(), e.text().slice(0, 160)])
  })
  p.on('request', (r) => {
    if (r.url().startsWith('http')) network.push(r.url())
  })
  p.setDefaultTimeout(5200)
  await p.goto(url)
  const click = async (name) => p.getByRole('button', { name, exact: true }).click()
  await p.locator('.km-current').waitFor()
  const text = () => p.locator('.km-current').innerText()
  const start = await text()
  await p
    .locator('.km-pair canvas')
    .first()
    .click({ position: { x: 80, y: 80 } })
  assert.notEqual(await text(), start)
  let space = p.locator('.km-space canvas')
  const hash = () => space.evaluate((c) => c.toDataURL().slice(-2200))
  const left = await hash()
  await space.press('ArrowLeft')
  assert.notEqual(await hash(), left)
  await click('2D')
  await click('3D')
  await p.locator('.km-strip select').selectOption('8')
  await p.getByLabel('반복 단계').press('End')
  assert.match(await p.locator('.km-status').innerText(), /멈췄/)
  await click('시작점 변경')
  await click('한 단계 앞으로')
  const t = await text()
  await click('실험 링크')
  const u = (await p.locator('textarea').inputValue()).split('#').pop()
  await click('닫기')
  await p.goto(url + '#' + u)
  await p.waitForTimeout(200)
  assert.equal(await text(), t)
  await click('초기화')
  assert.equal(await text(), start)
  await click('자동 실행')
  await p.waitForTimeout(1100)
  await click('멈추기')
  assert.notEqual(await text(), start)
  await click('시뮬레이터')
  assert.equal(await p.locator('.chooser a').count(), 175)
  const routes = await p
    .locator('.chooser a')
    .evaluateAll((as) => as.map((a) => a.getAttribute('href').split('?')[0]))
  assert.equal(new Set(routes).size, 175)
  await p.getByLabel('실험 검색').fill('159')
  await p.locator('.chooser a').click()
  await p.locator('[data-experiment="159"]').waitFor()
  console.log('K-means pixel, orbit, steps, convergence, link, navigation OK')
  for (const w of [1280, 320]) {
    await p.setViewportSize({ width: w, height: 890 })
    for (let i = 1; i <= 175; i++) {
      const slug = routes[i - 1]
      await p.goto(url + slug)
      const old = { 15: '.line-grip', 19: '.prediction', 25: '.dt-map', 69: '.curve' }[i]
      await p
        .locator(old || '[data-experiment="' + i + '"]')
        .first()
        .waitFor()
      if (!old && i !== 35 && w === 1280) {
        const checks = await p.evaluate(() => {
          const a = document.querySelector('.atlas')

          const cur = a.querySelector('.at-strip').innerHTML
          const step = a.querySelector('[aria-label="한 단계 앞으로"]')
          if (!step.disabled) step.click()
          else a.querySelector('[aria-label="한 단계 뒤로"]').click()
          return [cur, a.querySelectorAll('.at-strip .at-slider,.at-strip .at-toggle').length]
        })
        if (checks[1] !== 2 || checks[0] === (await p.locator('.at-strip').innerHTML()))
          fail.push([i, 'step'])
      }
      const result = await p.evaluate(() => [
        document.documentElement.scrollWidth - innerWidth,
        /NaN|Infinity|undefined/.test(document.body.innerText),
        document.querySelector('h1')?.innerText,
      ])
      if (result[0] > 1 || result[1] || !result[2]) fail.push([i, w, result])
    }
    console.log('175 lab screens at', w, 'done', fail.slice(0, 10))
  }
  assert.deepEqual(fail, [])
  if (url.startsWith('file:')) assert.deepEqual(network, [])
} finally {
  await browser.close()
}
