const fs = require('node:fs'),
  http = require('node:http'),
  path = require('node:path')
const types = {
  html: 'text/html; charset=utf-8',
  css: 'text/css',
  js: 'application/javascript',
  json: 'application/json',
  webmanifest: 'application/manifest+json',
  svg: 'image/svg+xml',
  png: 'image/png',
  woff2: 'font/woff2',
  txt: 'text/plain',
}
const server = http.createServer((req, res) => {
  const name = req.url.split('?')[0].slice(1) || 'index.html'
  const type = types[path.extname(name).slice(1)]
  if (!type || !/^(audio\/)?[\w-]+\.[\w]+$/.test(name)) {
    res.writeHead(404)
    return res.end()
  }
  fs.readFile(path.join(__dirname, 'public', name), (err, body) => {
    if (err) {
      res.writeHead(404)
      return res.end()
    }
    res.writeHead(200, { 'Content-Type': type, 'Cache-Control': 'no-cache' })
    res.end(body)
  })
})
if (require.main === module) server.listen(4187, '127.0.0.1')
module.exports = server
