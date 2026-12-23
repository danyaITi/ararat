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
      localStorage.ararat = JSON.stringify({ ...state, done: [0, 1, 7], saved: ['Բարև'] })
    })
    await c.setOffline(true)
    await p.reload()
    assert.equal(
      await p.evaluate(
        () =>
          new Set(
            vocabulary()
              .filter((w) => !w[0].includes(' '))
              .map((w) => w[0].toLowerCase().replace(/[՞՛։]/g, '')),
          ).size,
      ),
      500,
    )
    for (let i = 0; i < 6; i++) {
      await p.setViewportSize({ width: i % 2 ? 360 : 1240, height: 840 })
      await p.click('[data-action="level ' + i + '"]')
      await p.waitForTimeout(500)
      if (i < 2) await p.screenshot({ path: 'artifacts/course' + i + '.test.png' })
      await p.click('.examLink')
      await p.click('[data-action=test]')
      const r = await p.evaluate((i) => {
        const click = (a) => modal.querySelector('[data-action="' + a + '"]').click()
        function take(n) {
          const seen = new Set(),
            modes = {}
          for (let j = 0; j < 20; j++) {
            const [w, d, mode] = q.queue[0]
            if (unitFor.get(w).level !== state.level || new Set(q.labels).size !== 4) throw Error(w[0])
            seen.add(w)
            modes[mode] = (modes[mode] || 0) + 1
            const right = q.options.indexOf(w)
            click('answer ' + (j < n ? right : (right + 1) % 4))
            click('next')
          }
          if (seen.size !== 20 || Object.values(modes).some((n) => n !== 5)) throw Error('distribution')
        }
        take(15)
        if (state.tests[state.level].best !== 15) throw Error('threshold')
        click('test')
        take(16)
        if (state.tests[state.level].best !== 16 || !modal.innerText.includes('сдан'))
          throw Error('result')
        click('mistakes')
        if (q.set.length !== 4) throw Error('review')
        modal.close()
        return state.done
      }, i)
      assert.deepEqual(r.slice(0, 3), [0, 1, 7])
      assert.equal(r.length, 3 + i)
      await p.reload()
      assert(
        await p.evaluate((i) => state.level === codes[i] && state.tests[state.level].last === 16, i),
      )
      await p.click('.start')
      await p.click('[data-action=skip]')
      await p.evaluate(() => {
        let guard = 0
        while (q.queue.length && guard++ < 50) {
          const i = q.options.indexOf(q.queue[0][0])
          modal.querySelector('[data-action="answer ' + i + '"]').click()
          modal.querySelector('[data-action=next]').click()
        }
        if (!modal.innerText.includes('пройден')) throw Error('lesson')
      })
      await p.click('dialog .plain')
      await p.reload()
      assert(
        await p.evaluate(
          () =>
            state.done.includes(0) &&
            state.saved[0] === 'Բարև' &&
            courseNow().some((l) => state.done.includes(l.id)),
        ),
      )
      console.log(i, 'passed')
    }
    const validation = await p.evaluate(() => {
      let replies = 0
      for (const l of lessons) {
        if (l.words.some((w) => !w[1].includes('́'))) throw Error(l.name)
        if (!l.note?.startsWith('Диалог.')) continue
        state.level = l.level
        begin(l.words, l)
        q.card = l.words.length
        q.queue = q.queue.filter((item) => item[2] === 'reply')
        exercise()
        while (q.queue.length) {
          if (q.labels.length !== 4 || !modal.innerText.includes('собеседнику')) throw Error(l.name)
          answer(q.options.indexOf(q.queue[0][0]))
          modal.querySelector('[data-action=next]').click()
          replies++
        }
      }
      return [lessons.length, words.length, replies]
    })
    assert.deepEqual(validation, [190, 1507, 80])
    assert.deepEqual(errors, [])
  } finally {
    await b.close()
  }
})()
