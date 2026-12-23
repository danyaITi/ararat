const { chromium } = require('playwright')
const assert = require('node:assert/strict')
;(async () => {
  const b = await chromium.launch()
  try {
    const c = await b.newContext(),
      p = await c.newPage(),
      errors = []
    p.on('pageerror', (err) => errors.push(err.message))
    await p.goto(process.env.BASE_URL)
    await p.evaluate(async () => {
      await navigator.serviceWorker.ready
      await document.fonts.ready
    })
    await c.setOffline(true)
    await p.reload()
    await p.emulateMedia({ reducedMotion: 'reduce' })
    for (const width of [320, 375, 768, 1024, 1440]) {
      await p.setViewportSize({ width, height: width < 500 ? 690 : 900 })
      await p.evaluate(async () => document.fonts.ready.then(() => true))
      const issues = await p.evaluate(() => {
        const problems = []
        function fits(tag) {
          if (document.documentElement.scrollWidth > innerWidth + 1) problems.push('page ' + tag)
          if (modal.open && modal.scrollWidth > modal.clientWidth + 1) problems.push('dialog ' + tag)
        }
        for (const level of ['B2', 'C1', 'C2']) {
          state.level = level
          tab = 0
          state.done = []
          render()
          fits(level)
          const title = $('.hero h1'),
            cta = $('.hero .start')
          for (const l of courseNow()) {
            title.textContent = l.name
            title.className = l.name.length > 13 ? 'long' : ''
            if (cta.getBoundingClientRect().bottom + 3 > $('.hero').getBoundingClientRect().bottom)
              problems.push('button ' + l.name)
          }
          const longest = courseNow()
            .flatMap((l) => l.words)
            .sort((a, b) => b[0].length - a[0].length)[0]
          const unit = unitFor.get(longest)
          begin(unit.words, unit)
          q.card = unit.words.indexOf(longest)
          exercise()
          fits('long ' + level)
          modal.close()
          tab = 1
          render()
          fits('dictionary ' + level)
          if (document.querySelectorAll('.entry .stress').length < 192) problems.push('missing stress')
          tab = 0
        }
        return problems
      })
      console.log(width, issues)
      errors.push(...issues)
      await p.evaluate(() => {
        state.level = 'C2'
        tab = 0
        state.done = courses.C2.slice(0, 22).map((l) => l.id)
        render()
      })
      await p.screenshot({ path: 'artifacts/home-' + width + '.png' })
      await p.click('.start')
      await p.screenshot({ path: 'artifacts/dialog-' + width + '.png' })
      await p.click('dialog .plain')
    }
    assert.deepEqual(errors, [])
  } finally {
    await b.close()
  }
})()
