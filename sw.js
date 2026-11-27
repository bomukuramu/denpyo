// バー伝票：オフライン起動用（v3）
// 開くたびに、まずネットから最新版を取りに行く（4秒待っても来なければ保存済みの版を表示）
// 圏外のときは保存済みの版で起動する
// ※ 伝票データ（localStorage）には一切触れません
const CACHE = 'bar-denpyo-v3';
const ASSETS = ['./', './index.html'];

self.addEventListener('install', e => {
  e.waitUntil(caches.open(CACHE).then(c => c.addAll(ASSETS.map(u => new Request(u, { cache: 'reload' })))).then(() => self.skipWaiting()));
});

self.addEventListener('activate', e => {
  e.waitUntil(
    caches.keys()
      .then(keys => Promise.all(keys.filter(k => k !== CACHE).map(k => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', e => {
  const req = e.request;
  if (req.method !== 'GET' || new URL(req.url).origin !== location.origin) return;
  const key = req.url.split('?')[0];
  e.respondWith(caches.open(CACHE).then(async cache => {
    const fromNet = fetch(req, { cache: 'no-store' }).then(res => {
      if (res && res.ok) cache.put(key, res.clone());
      return res;
    });
    const fallback = async () => (await cache.match(key)) || (await cache.match('./index.html')) || (await cache.match('./'));
    try {
      // ネット優先。遅い・つながらないときは保存済みの版
      return await Promise.race([
        fromNet,
        new Promise((_, rej) => setTimeout(() => rej(new Error('slow')), 4000)),
      ]);
    } catch (_) {
      const hit = await fallback();
      if (hit) return hit;
      return fromNet;
    }
  }));
});
