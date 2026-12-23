const version = 'ararat-12'
self.oninstall = (e) =>
  e.waitUntil(
    caches
      .open(version)
      .then((c) =>
        c.addAll([
          './',
          'index.html',
          'app.js',
          ...['A1', 'A2', 'B1', 'B2', 'C1', 'C2'].map((k) => 'audio/' + k + '.json'),
          'style.css',
          'icons.js',
          'data.js',
          'logo.svg',
          'scene.svg',
          'manifest.webmanifest',
          '192.png',
          '512.png',
          'latin.woff2',
          'cyrillic.woff2',
        ]),
      )
      .then(() => self.skipWaiting()),
  )
self.onactivate = (e) =>
  e.waitUntil(
    caches
      .keys()
      .then((keys) =>
        Promise.all(
          keys.filter((k) => k.startsWith('ararat-') && k !== version).map((k) => caches.delete(k)),
        ),
      )
      .then(() => clients.claim()),
  )
self.onfetch = (e) => {
  if (e.request.method === 'GET')
    e.respondWith(
      caches
        .open(version)
        .then((cache) => cache.match(e.request, { ignoreSearch: true }))
        .then((r) => r || fetch(e.request)),
    )
}
