/*
 * Service worker: laat de app starten uit de cache, ook zonder internet.
 *
 * - De pagina komt direct uit de cache; op de achtergrond halen we de nieuwste
 *   op. Die zie je bij de volgende start.
 * - Een nieuwe pagina wordt pas bewaard als al haar scripts en stijlen ook
 *   binnen zijn. Zo krijg je nooit een pagina waar de helft van ontbreekt.
 * - Kaarttegels bewaren we niet: de kaart heeft dus internet nodig.
 */
const PAGE = "bk-page-v1";
const ASSETS = "bk-assets-v1";
const DATA = "bk-data-v1";
const STATIC = "/_next/static/";

const assetsIn = (html) => [
  ...new Set(html.match(/\/_next\/static\/[^"'\\\s<>)]+/g) ?? []),
];

async function addMissing(cache, urls) {
  await Promise.all(
    urls.map(async (url) => {
      if (await cache.match(url)) return;
      const res = await fetch(url);
      if (!res.ok) throw new Error(`${url} -> ${res.status}`);
      await cache.put(url, res);
    })
  );
}

async function refreshPage() {
  const res = await fetch("/", { cache: "no-cache" });
  if (!res.ok || res.redirected) throw new Error(`pagina -> ${res.status}`);
  const html = await res.clone().text();
  await addMissing(await caches.open(ASSETS), assetsIn(html));
  await (await caches.open(PAGE)).put("/", res.clone());
  return res;
}

/** Gooit scripts van oude versies weg, behalve wat nog in gebruik is. */
async function prune(inUse) {
  const page = await (await caches.open(PAGE)).match("/");
  if (!page) return;
  const keep = new Set([...inUse, ...assetsIn(await page.text())]);
  const cache = await caches.open(ASSETS);
  for (const req of await cache.keys()) {
    if (!keep.has(new URL(req.url).pathname)) await cache.delete(req);
  }
}

self.addEventListener("install", (event) => {
  event.waitUntil(refreshPage().then(() => self.skipWaiting()));
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    (async () => {
      const current = [PAGE, ASSETS, DATA];
      for (const key of await caches.keys()) {
        if (key.startsWith("bk-") && !current.includes(key)) {
          await caches.delete(key);
        }
      }
      await self.clients.claim();
    })()
  );
});

// De app meldt welke bestanden hij geladen heeft, ook die van de kaart.
self.addEventListener("message", (event) => {
  if (event.data?.type !== "in-use") return;
  const urls = event.data.urls.filter((u) => u.startsWith(STATIC));
  event.waitUntil(
    (async () => {
      await addMissing(await caches.open(ASSETS), urls);
      await prune(urls);
    })().catch(() => {})
  );
});

self.addEventListener("fetch", (event) => {
  const { request } = event;
  if (request.method !== "GET") return;
  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return;

  if (request.mode === "navigate" && url.pathname === "/") {
    const fresh = refreshPage();
    event.waitUntil(fresh.catch(() => {}));
    event.respondWith(
      caches
        .open(PAGE)
        .then((c) => c.match("/"))
        .then((hit) => hit ?? fresh.catch(() => fetch(request)))
    );
    return;
  }

  // Deze bestanden hebben een hash in hun naam en veranderen dus nooit.
  if (url.pathname.startsWith(STATIC)) {
    event.respondWith(
      (async () => {
        const cache = await caches.open(ASSETS);
        const hit = await cache.match(url.pathname);
        if (hit) return hit;
        const res = await fetch(request);
        if (res.ok) event.waitUntil(cache.put(url.pathname, res.clone()));
        return res;
      })()
    );
    return;
  }

  // Openingstijden: liefst vers, anders de laatste die we hebben.
  if (url.pathname === "/api/cafes") {
    event.respondWith(
      (async () => {
        const cache = await caches.open(DATA);
        try {
          const res = await fetch(request);
          if (res.ok) event.waitUntil(cache.put("/api/cafes", res.clone()));
          return res;
        } catch (err) {
          const hit = await cache.match("/api/cafes");
          if (hit) return hit;
          throw err;
        }
      })()
    );
  }
});
