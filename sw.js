/* Tensor — Service Worker
   - الصفحات والملفات بتفتح من الجهاز فورًا، وبتتحدّث من السيرفر في الخلفية.
   - لو الصفحة نفسها اتغيّرت على السيرفر: بنبلّغها، وبتعيد التحميل لوحدها لو المستخدم لسه ما لمسهاش.
   - لو غيّرت ملفات كتير مرة واحدة: زوّد رقم النسخة في CACHE. */
const CACHE = "tensor-shell-v7";
const PAGES = ["index", "dashboard", "scanner", "student_serch", "student_edit", "student_delete", "student_registration", "student_notes", "student_report",
  "manage_exams", "manage_groups", "exam_builder", "exam", "parent_portal", "receipts", "honor", "schedule", "settings", "staff", "backup", "audit_log", "offline"];
const FILES = ["manifest.json", "milex-common.js", "milex-session.js", "milex-theme-sync.js", "milex-ui.js", "milex-schedule.js", "milex-motion.js", "milex-install.js",
  "milex-ai.js", "milex-copilot.js", "milex-download.js", "milex-theme.css", "milex-dark.css", "milex-pages.css", "milex-mobile.css",
  "vendor/supabase.js", "vendor/chart.js", "vendor/qrcode.js", "vendor/html5-qrcode.js",
  "logo.webp", "logo-dark.webp", "favicon.png", "icon-192.png", "milo/body-thumbsup.webp"];
const SHELL = ["./"].concat(PAGES.map(p => `./${p}.html`), FILES.map(f => `./${f}`));
const FONT_HOSTS = ["fonts.googleapis.com", "fonts.gstatic.com"];

self.addEventListener("install", event => {
  event.waitUntil(caches.open(CACHE)
    .then(cache => Promise.all(SHELL.map(u => cache.add(new Request(u, { cache: "reload" })).catch(() => null))))
    .then(() => self.skipWaiting()));
});
self.addEventListener("activate", event => {
  event.waitUntil(caches.keys()
    .then(keys => Promise.all(keys.filter(key => key.startsWith("tensor-") && key !== CACHE).map(key => caches.delete(key))))
    .then(() => self.clients.claim()));
});

async function refresh(cache, key, cached, clientId) {
  const res = await fetch(key, { cache: "no-cache", credentials: "same-origin" });
  if (!res.ok) return res;
  if (cached && clientId) {
    const [a, b] = await Promise.all([cached.text(), res.clone().text()]);
    if (a !== b) {
      await cache.put(key, res.clone());
      const client = await self.clients.get(clientId);
      if (client) client.postMessage({ type: "milex-page-updated" });
      return res;
    }
  }
  await cache.put(key, res.clone());
  return res;
}

async function page(event) {
  const url = new URL(event.request.url);
  const key = url.origin + url.pathname;                 // exam.html?e=... = نفس الصفحة
  const cache = await caches.open(CACHE);
  const cached = await cache.match(key);
  if (cached) {
    const id = event.resultingClientId || event.clientId;
    event.waitUntil(refresh(cache, key, cached.clone(), id).catch(() => {}));
    return cached;
  }
  try { return await refresh(cache, key); }
  catch (e) { return (await cache.match("./offline.html")) || Response.error(); }
}

const checked = new Map();                               // آخر مرة اتأكدنا من كل ملف: مرة كل 3 دقايق تكفي بدل كل صفحة
async function asset(event) {
  const cache = await caches.open(CACHE);
  const cached = await cache.match(event.request);
  if (cached && Date.now() - (checked.get(event.request.url) || 0) < 180000) return cached;
  checked.set(event.request.url, Date.now());
  const net = fetch(event.request).then(async res => {
    if (res.ok) await cache.put(event.request, res.clone());
    return res;
  });
  if (!cached) return net;                               // ملف ناقص يرجّع خطأ حقيقي، مش صفحة HTML مكانه
  event.waitUntil(net.catch(() => {}));
  return cached;
}

async function font(event) {
  const cache = await caches.open(CACHE);
  const cached = await cache.match(event.request);
  if (cached) return cached;
  const res = await fetch(event.request);
  if (res.ok || res.type === "opaque") await cache.put(event.request, res.clone());
  return res;
}

self.addEventListener("fetch", event => {
  const req = event.request;
  if (req.method !== "GET") return;
  const url = new URL(req.url);
  if (FONT_HOSTS.includes(url.hostname)) return event.respondWith(font(event));
  if (url.origin !== self.location.origin) return;       // Supabase دايمًا مباشر من السيرفر
  event.respondWith(req.mode === "navigate" || req.destination === "document" ? page(event) : asset(event));
});
