const { chromium } = require('playwright')
const assert = require('node:assert/strict')
;(async () => {
  let b = await chromium.launch()
  try {
    let c = await b.newContext(),
      p = await c.newPage()
    p.setDefaultTimeout(30000)
    p.on('pageerror', console.error)
    await p.goto(process.env.BASE_URL)
    await p.evaluate(async () => {
      await navigator.serviceWorker.ready
    })
    await p.evaluate(() => {
      localStorage.ararat = JSON.stringify({ ...state, voice: 1, goal: 30, saved: ['Բարև'] })
    })
    await c.setOffline(true)
    await p.reload()
    assert.deepEqual(
      await p.evaluate(() => [state.goal, state.saved, JSON.parse(localStorage.ararat).voice ?? null]),
      [30, ['Բարև'], null],
    )
    let check = await p.evaluate(async () => {
      const recordings = Object.assign({}, ...(await Promise.all(codes.map(loadPack))))
      const ctx = new AudioContext(),
        durations = []
      for (const word of words) {
        const t = word[0]
        if (!(await loadPack(unitFor.get(word).level))[t]) throw Error('Wrong audio pack: ' + t)
        let bytes = Uint8Array.from(atob(recordings[t]), (x) => x.charCodeAt(0))
        let buffer = await ctx.decodeAudioData(bytes.buffer)
        if (buffer.getChannelData(0).filter((x) => Math.abs(x) > 0.01).length < 500) throw Error(t)
        durations.push(buffer.duration)
      }
      await ctx.close()
      window.packsForTest = recordings
      return [
        durations.length,
        new Set(Object.values(recordings)).size,
        Math.min(...durations),
        Math.max(...durations),
      ]
    })
    console.log(check)
    assert.deepEqual(check.slice(0, 2), [1507, 1507])
    async function play(selector) {
      await p.locator(selector).first().click()
      await p.waitForFunction(() => !player.paused && player.currentTime > 0)
    }
    await play('.daily .sound')
    await p.click('[data-action="settings"]')
    await play('.preview')
    assert(await p.evaluate(() => player.src.endsWith(packsForTest[words[1][0]])))
    await p.click('dialog .plain')
    await p.click('.start')
    await play('dialog .sound')
    assert(await p.evaluate(() => player.src.endsWith(packsForTest[words[0][0]])))
    await p.click('[data-action="card"]')
    for (const width of [1111, 360]) {
      await p.setViewportSize({ width, height: 909 })
      await p.waitForTimeout(300)
      assert(
        await p.evaluate(() => {
          const center = (el) => {
            const r = el.getBoundingClientRect()
            return r.left + r.width / 2
          }
          return Math.abs(center(modal) - center($('.face strong'))) < 1
        }),
      )
    }
    await p.click('dialog .plain')
    await p.click('[data-action="tab 1"]')
    await play('[data-action="audio 147"]')
    await p.waitForFunction(() => player.ended && !document.querySelector('.playing'))
    await p.click('[data-action="tab 0"]')
    for (let i = 1; i < 6; i++) {
      await p.click('[data-action="level ' + i + '"]')
      await p.reload()
      await p.locator('.lesson').last().click()
      await play('dialog .sound')
      assert(
        await p.evaluate(async () => player.src.endsWith((await loadPack(state.level))[q.set[0][0]])),
      )
      await p.click('dialog .plain')
    }
    console.log('offline OK')
  } finally {
    await b.close()
  }
})()
