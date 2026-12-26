const scope = new URL(self.registration.scope);
const cachePrefix = `multiplication-quest:${scope.pathname}:`;
const cacheName = `${cachePrefix}v15`;
const indexUrl = new URL('index.html', scope);
const assets = ['manifest.webmanifest', 'native-bridge.js', 'audio-engine.js', 'icon-192.png?v=4', 'icon-512.png?v=4']
    .map((path) => new URL(path, scope).href);

self.addEventListener('install', (event) => {
    const files = [indexUrl.href, ...assets].map((url) => new Request(url, { cache: 'reload' }));
    event.waitUntil(caches.open(cacheName).then((cache) => cache.addAll(files)));
});

self.addEventListener('activate', (event) => {
    event.waitUntil((async () => {
        const names = await caches.keys();
        const outdated = names.filter((name) => name.startsWith(cachePrefix) && name !== cacheName);
        await Promise.all(outdated.map((name) => caches.delete(name)));
        await self.clients.claim();
    })());
});

self.addEventListener('fetch', (event) => {
    const { request } = event;
    if (request.method !== 'GET') return;

    const url = new URL(request.url);
    const isGamePage = url.origin === scope.origin
        && (url.pathname === scope.pathname || url.pathname === indexUrl.pathname);

    if (request.mode === 'navigate' && isGamePage) {
        event.respondWith((async () => {
            try {
                const response = await fetch(request);
                if (response.ok && !response.redirected && !url.search) {
                    const copy = response.clone();
                    await caches.open(cacheName)
                        .then((cache) => cache.put(indexUrl.href, copy))
                        .catch(() => {});
                }
                return response;
            } catch {
                return (await caches.match(indexUrl.href, { cacheName })) ?? Response.error();
            }
        })());
    } else if (assets.includes(url.href)) {
        event.respondWith((async () => {
            return (await caches.match(request, { cacheName })) ?? fetch(request);
        })());
    }
});
