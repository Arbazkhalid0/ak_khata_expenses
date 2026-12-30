const CACHE_NAME = "ak-khata-v8-cache-6";
const ASSETS = ["./", "./index.html", "./styles.css", "./icons.js", "./storage.js", "./calc.js", "./charts.js", "./app.js", "./manifest.json"];
self.addEventListener("install", (e) => { e.waitUntil(caches.open(CACHE_NAME).then((c) => c.addAll(ASSETS))); self.skipWaiting(); });
self.addEventListener("activate", (e) => { e.waitUntil(caches.keys().then((ks) => Promise.all(ks.filter((k) => k !== CACHE_NAME).map((k) => caches.delete(k))))); self.clients.claim(); });
self.addEventListener("fetch", (e) => {
  if (e.request.method !== "GET") return;
  e.respondWith(caches.match(e.request).then((c) => c || fetch(e.request).then((r) => { const cp = r.clone(); caches.open(CACHE_NAME).then((ca) => ca.put(e.request, cp)); return r; }).catch(() => caches.match("./index.html"))));
});
