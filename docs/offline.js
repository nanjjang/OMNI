// Only the public build belongs in this cache. Never cache navigations,
// query strings, data URLs, user-selected files or generated tools.
const scope = self.registration.scope;
const files = {"index.html":"56acad77c704d367f1f52f7d07beac52c2651a6b22f924ec94fac6e2c510a3e1","studio.webmanifest":"e902e1d3019a6decb228185d8a10a36c3b25f63f5b3719addfc091dfa9b87c5b","studio-192.png":"a9c9951cfeb8b14c5e58c656260afa7da8ea6a462466218ba42015277a28a7e6","studio-512.png":"4945f7102d7861c73c50bc331b3836b8dbc1751dfb99696a535fbc95d3012f19","studio-safe.png":"c7ae8167e0d06cf7fa003ce7072215ad313ed0518891e42dc175c57b3249403d"};
const info = {"version":"0.20.0","bytes":1482348,"build":"6038324435990d85a30e68f4b0c5b46a29e7f2033c8b5f9212d9b9f2ea7cd886"};
const prefix = "omni.studio/" + encodeURIComponent(scope) + "/";
const key = prefix + info.build;
const url = (name) => new URL(name, scope).href;
const index = url("index.html");
const assets = new Set(Object.keys(files).map(url));
const hex = (buf) =>
  Array.from(new Uint8Array(buf), (n) => n.toString(16).padStart(2, "0")).join(
    "",
  );

async function storeBuild() {
  // A rolling deployment might serve a mix of older and newer files.
  // Verify every byte before replacing any part of a known-good build.
  const responses = await Promise.all(
    Object.entries(files).map(async ([file, expected]) => {
      const target = url(file);
      const res = await fetch(target, {
        cache: "no-store",
        credentials: "omit",
        redirect: "error",
        referrerPolicy: "no-referrer",
      });
      if (
        res.status !== 200 ||
        hex(
          await crypto.subtle.digest(
            "SHA-256",
            await res.clone().arrayBuffer(),
          ),
        ) !== expected
      )
        throw Error("Incomplete Studio update");
      return [target, res];
    }),
  );
  const target = await caches.open(key);
  for (const [name, res] of responses) await target.put(name, res);
}
self.addEventListener("install", (event) => {
  event.waitUntil(
    (async () => {
      await storeBuild();
      await self.skipWaiting();
    })(),
  );
});
self.addEventListener("activate", (event) => {
  event.waitUntil(
    (async () => {
      for (const name of await caches.keys())
        if (name.startsWith(prefix) && name !== key) await caches.delete(name);
      await self.clients.claim();
    })(),
  );
});
self.addEventListener("message", (event) => {
  if (event.data !== "omni:status" && event.data !== "omni:repair") return;
  const port = event.ports[0];
  if (!port) return;
  event.waitUntil(
    (async () => {
      try {
        let available = await caches.has(key);
        if (available) {
          const cache = await caches.open(key);
          const stored = new Set((await cache.keys()).map((r) => r.url));
          available = Array.from(assets).every((asset) => stored.has(asset));
        }
        if (!available && event.data === "omni:repair") {
          await storeBuild();
          available = true;
        }
        port.postMessage({ ...info, available });
      } catch {
        port.postMessage({ available: false });
      }
    })(),
  );
});
self.addEventListener("fetch", (event) => {
  const { request } = event;
  if (request.method !== "GET") return;
  const location = new URL(request.url);
  location.hash = "";
  const canonical = location.origin + location.pathname;
  if (
    request.mode === "navigate" &&
    (canonical === scope || canonical === index)
  ) {
    event.respondWith(
      (async () => {
        let online;
        try {
          online = await fetch(request);
          if (online.status < 500) return online;
        } catch {}
        const stored = await caches.match(index, { cacheName: key });
        return stored || online || Response.error();
      })(),
    );
  } else if (assets.has(location.href) && location.href !== index) {
    event.respondWith(
      caches
        .match(location.href, { cacheName: key })
        .then((hit) => hit || fetch(request)),
    );
  }
});
