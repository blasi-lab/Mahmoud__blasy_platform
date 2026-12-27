/* ============================================================
   sw.js — قشرة المنصة للعمل من غير نت
   القاعدة: مفيش صفحة ولا ستايل قديم بعد أي نشر.
   كل الطلبات بتروح للنت الأول، والكاش بديل بس لما النت يقطع.
   ============================================================ */
const VERSION = "20261227a";
const CACHE = "blasy-shell-" + VERSION;

/* القشرة: كل صفحة، كل ستايل، كل سكربت، أيقونات التثبيت، وصور الصفحة الرئيسية.
   لو ملف منهم مش موجود، التثبيت بيكمل والباقي بيتخزن. */
const SHELL = [
  "./",
  "./index.html",
  "./login.html",
  "./register.html",
  "./student.html",
  "./teacher.html",
  "./secretary.html",
  "./parent.html",
  "./app.html",
  "./offline.html",
  "./style.css",
  "./landing.css",
  "./student-dash.css",
  "./student-dash.js",
  "./app.js",
  "./assets/site-auth.js",
  "./assets/lab.js",
  "./assets/labs.js",
  "./assets/mini-lab.js",
  "./manifest.webmanifest",
  "./assets/logo-192.png",
  "./assets/logo-512.png",
  "./assets/logo-180.png",
  "./assets/logo-maskable-512.png",
  "./assets/logo-tile.svg",
  "./assets/favicon-48.png",
  "./assets/hero-portrait.jpg",
  "./assets/hall.jpg",
  "./assets/board-environment.jpg",
  "./assets/board-shm.jpg",
  "./assets/board-waves.jpg",
  "./assets/gallery-integrated.jpg",
  "./assets/gallery-physics.jpg",
  "./assets/physics/einstein.webp",
  "./assets/physics/tesla.webp",
  "./assets/physics/stage-1.webp",
  "./assets/physics/stage-2.webp",
  "./assets/physics/stage-3.webp",
  "./hero-anim.mp4",
  "./assets/hero-lesson.mp4"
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
      /* أي إصدار في الرابط (؟v=) ميفرقش وقت الانقطاع: بنطابق بنفس المسار */
      const hit = await cache.match(req, { ignoreSearch: true });
      if (hit) return hit;
      if (req.mode === "navigate") {
        const offline = await cache.match("./offline.html", { ignoreSearch: true });
        if (offline) return offline;
        const shell = (await cache.match("./index.html", { ignoreSearch: true })) || (await cache.match("./", { ignoreSearch: true }));
        if (shell) return shell;
      }
      throw err;
    }
  })());
});
