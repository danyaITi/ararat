const { chromium } = require('playwright')
;(async () => {
  let b = await chromium.launch()
  try {
    let c = await b.newContext(),
      p = await c.newPage()
    p.on('pageerror', console.error)
    await p.goto(process.env.BASE_URL)
    await p.waitForTimeout(700)
    for (let width of [1340, 390, 990]) {
      await p.setViewportSize({ width, height: 860 })
      await p.waitForTimeout(500)
      await p.screenshot({ path: 'artifacts/' + width + '.test.png' })
    }
    await p.setViewportSize({ width: 360, height: 800 })
    await p.evaluate(() => {
      state.done = [0, 1]
      render()
    })
    await p.waitForTimeout(600)
    await p.screenshot({ path: 'artifacts/small.test.png' })
    await p.evaluate(() => navigator.serviceWorker.ready.then(() => true))
    await c.setOffline(true)
    await p.reload()
    let click = (a) =>
      p
        .locator('[data-action="' + a + '"]')
        .first()
        .click({ timeout: 2000 })
    await click('start 0')
    await click('skip')
    for (let i = 0; i < 13; i++) {
      let a = await p.evaluate(() => q.options.indexOf(q.queue[0][0]))
      await click('answer ' + (i ? a : (a + 1) % 4))
      await click('next')
    }
    await click('close')
    await p.reload()
    console.log(await p.evaluate(() => localStorage.ararat))
    await click('tab 1')
    await click('mark 0')
    await click('filter 2')
    await click('practice')
    await click('close')
    await click('tab 2')
    await click('letters')
    await click('answer 1')
    console.log('ok')
  } finally {
    await b.close()
  }
})()
