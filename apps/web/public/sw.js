// Three jobs: show alerts, take files shared from other apps, and open the home page offline.
const CACHE = "owed-v1"; // Raise this when a file under /vendor or /ocr changes.
self.addEventListener("install", (e) => {
  e.waitUntil(
    caches
      .open(CACHE)
      .then((c) => c.add("/"))
      .catch(() => {}),
  );
  self.skipWaiting();
});
self.addEventListener("activate", (e) =>
  e.waitUntil(
    caches
      .keys()
      .then((ks) => Promise.all(ks.filter((k) => k !== CACHE && k !== "shared").map((k) => caches.delete(k))))
      .then(() => self.clients.claim()),
  ),
);

async function takeShare(request) {
  const form = await request.formData(),
    file = form.get("file");
  const text = [form.get("title"), form.get("text"), form.get("url")].filter(Boolean).join("\n");
  const c = await caches.open("shared");
  if (file?.size)
    await c.put(
      "/shared-file",
      new Response(file, {
        headers: { "content-type": file.type || "text/plain", "x-name": encodeURIComponent(file.name || "shared") },
      }),
    );
  else if (text) await c.put("/shared-text", new Response(text));
  return Response.redirect("/app/new?shared=1", 303);
}
self.addEventListener("fetch", (e) => {
  const { request } = e,
    url = new URL(request.url);
  if (url.origin !== location.origin) return;
  if (request.method === "POST" && url.pathname === "/share") return e.respondWith(takeShare(request));
  if (request.method !== "GET") return;
  // Files with a hash in their name never change. The reading engine is large, so it is kept too.
  if (/^\/(_next\/static|vendor|ocr)\//.test(url.pathname)) {
    return e.respondWith(
      caches.open(CACHE).then(
        async (c) =>
          (await c.match(request)) ??
          fetch(request).then((r) => {
            if (r.ok) c.put(request, r.clone());
            return r;
          }),
      ),
    );
  }
  if (request.mode === "navigate" && url.pathname === "/") {
    return e.respondWith(
      fetch(request)
        .then((r) => {
          if (r.ok) {
            const copy = r.clone();
            caches.open(CACHE).then((c) => c.put("/", copy));
          }
          return r;
        })
        .catch(async () => (await caches.match("/")) ?? Response.error()),
    );
  }
});
self.addEventListener("push", (e) => {
  const n = e.data?.json() ?? {};
  e.waitUntil(
    self.registration.showNotification(n.title ?? "Owed", {
      body: n.body,
      icon: "/icon-192.png",
      badge: "/icon-192.png",
      data: { url: n.url ?? "/app" },
    }),
  );
});
self.addEventListener("notificationclick", (e) => {
  e.notification.close();
  const url = new URL(e.notification.data?.url ?? "/app", location.origin);
  if (url.origin === location.origin) e.waitUntil(self.clients.openWindow(url.href));
});
