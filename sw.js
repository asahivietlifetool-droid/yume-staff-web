/* Yume Staff – service worker (trang tĩnh staff.yumebeautyspa.com).
   Giữ sẵn trang app trong máy → mở từ màn hình chính là hiện ngay, kể cả mạng chậm.
   Cách làm: hiện bản đã lưu ngay, đồng thời tải bản mới; nếu bản mới khác thì lưu lại và báo app "có bản mới".
   Không chạm tới lệnh gửi máy chủ (script.google.com) hay menu-data.js: chỉ xử lý trang app, manifest và biểu tượng. */
const C = 'yume-staff-v1';
const SHELL = ['./', 'manifest.webmanifest', 'img/icon-180.png', 'img/icon-512.png'];
// Bản 49: trang chấm công riêng (chamcong/) – một "trang app" thứ hai, lưu riêng một bản
const CC = ['chamcong/', 'chamcong/manifest.webmanifest', 'img/icon-cc-180.png', 'img/icon-cc-512.png'];
const base = new URL('./', self.registration.scope), ccBase = new URL('chamcong/', base);
const isPage = p => p === base.pathname || p === base.pathname + 'index.html' || p === ccBase.pathname || p === ccBase.pathname + 'index.html';
const isShell = u => u.origin === base.origin && (isPage(u.pathname) || SHELL.concat(CC).some(s => new URL(s, base).pathname === u.pathname));
const pageKey = p => (p.indexOf(ccBase.pathname) === 0 ? ccBase : new URL('./', base)).href;

self.addEventListener('install', e => { e.waitUntil(caches.open(C).then(c => c.addAll(SHELL)).then(() => self.skipWaiting())); });
self.addEventListener('activate', e => { e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k !== C).map(k => caches.delete(k)))).then(() => self.clients.claim())); });

self.addEventListener('fetch', e => {
  const req = e.request, u = new URL(req.url);
  if (req.method !== 'GET' || !isShell(u)) return; // mọi thứ khác đi thẳng mạng
  const key = req.mode === 'navigate' || isPage(u.pathname) ? pageKey(u.pathname) : u.origin + u.pathname;
  e.respondWith(caches.open(C).then(async c => {
    const old = await c.match(key), oldCopy = old ? old.clone() : null; // bản sao để so, vì bản gốc trả ngay cho trang
    const fresh = fetch(key, { cache: 'no-store' }).then(async res => {
      if (res && res.ok) {
        const copy = res.clone();
        if (oldCopy && (key === new URL('./', base).href || key === ccBase.href)) {
          const [a, b] = await Promise.all([oldCopy.text(), copy.clone().text()]);
          if (a !== b) { await c.put(key, copy); (await self.clients.matchAll()).forEach(cl => cl.postMessage('yume-update')); return res; }
        }
        await c.put(key, copy);
      }
      return res;
    }).catch(() => old);
    if (old) { e.waitUntil(fresh); return old; }
    return fresh;
  }));
});
