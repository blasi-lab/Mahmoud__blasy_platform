/* ============================================================
   sw.js — قشرة المنصة للعمل من غير نت
   القاعدة: مفيش صفحة ولا ستايل قديم بعد أي نشر.
   كل الطلبات بتروح للنت الأول، والكاش بديل بس لما النت يقطع.
   ============================================================ */
const VERSION = "20261226c";
const CACHE = "blasy-shell-" + VERSION;
const SHELL = [
  "./",
  "./index.html",
  "./login.html",
  "./register.html",
  "./style.css?v=20261225n",
  "./landing.css?v=20261226c",
  "./assets/lab.js?v=20261225i",
  "./assets/labs.js?v=20261225i",
  "./assets/mini-lab.js?v=20261225i",
  "./assets/site-auth.js?v=20261225i",
  "./manifest.webmanifest",
  "./assets/logo-192.png",
  "./assets/logo-512.png",
  "./assets/logo-tile.svg",
  "./assets/logo-maskable-512.png"
];

self.addEventListener("install", (e) => {
  e.waitUntil((async () => {
    const c = await caches.open(CACHE);
    await Promise.allSettled(SHELL.map((u) => c.add(new Request(u, { cache: "reload" }))));
    await self.skipWaiting();
  })());
});

self.addEventListener("activate", (e) => {
  e.waitUntil((async () => {
    const keys = await caches.keys();
    await Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k)));
    await self.clients.claim();
  })());
});

self.addEventListener("message", (e) => {
  if (e.data === "SKIP_WAITING") self.skipWaiting();
});

function isFresh(url) {
  return /\.(?:html|css|js|webmanifest)$/i.test(url.pathname) || url.pathname.endsWith("/");
}

self.addEventListener("fetch", (e) => {
  const req = e.request;
  if (req.method !== "GET") return;
  const url = new URL(req.url);
  if (url.origin !== self.location.origin) return;          // سوبابيز والخطوط بره الكاش
  if (url.pathname.includes("/rest/") || url.pathname.includes("/auth/")) return;

  e.respondWith((async () => {
    const cache = await caches.open(CACHE);
    try {
      const fresh = await fetch(req, { cache: isFresh(url) ? "no-store" : "default" });
      if (fresh && fresh.ok) { cache.put(req, fresh.clone()).catch(() => {}); }
      return fresh;
    } catch (err) {
      const hit = await cache.match(req, { ignoreSearch: !isFresh(url) });
      if (hit) return hit;
      if (req.mode === "navigate") {
        const shell = (await cache.match("./index.html")) || (await cache.match("./"));
        if (shell) return shell;
      }
      throw err;
    }
  })());
});
