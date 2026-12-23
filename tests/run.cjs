const { spawn } = require('node:child_process')
const path = require('node:path')
const server = require('../server.cjs')
const { mkdirSync } = require('node:fs')
mkdirSync('artifacts', { recursive: true })
server.listen(0, '127.0.0.1', async () => {
  try {
    for (const file of ['test.cjs', 'course-test.cjs', 'audio-test.cjs', 'layout.cjs']) {
      await new Promise((resolve, reject) => {
        const child = spawn(process.execPath, [path.join(__dirname, file)], {
          stdio: 'inherit',
          env: { ...process.env, BASE_URL: 'http://127.0.0.1:' + server.address().port + '/' },
        })
        child.once('error', reject)
        child.once('exit', (code) => (code === 0 ? resolve() : reject(Error(file + ' failed'))))
      })
    }
  } catch (e) {
    console.error(e)
    process.exitCode = 1
  } finally {
    server.close()
  }
})
