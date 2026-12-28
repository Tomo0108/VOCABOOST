/**
 * オフライン対応。ビルドツールに依存しない手書きの Service Worker。
 * - 画面（HTML）: ネットワーク優先。つながらないときは保存済みの画面を返す
 * - /_next/static・画像など: キャッシュ優先（ファイル名にハッシュが付くため古くならない）
 */
const CACHE = "vocaboost-v1";
const PAGES = ["/", "/study", "/study/session", "/review", "/mistakes", "/words", "/words/detail", "/settings"];
const ASSETS = ["/manifest.webmanifest", "/icon-192.png", "/icon-512.png"];

async function cachePage(cache, path) {
  const res = await fetch(path, { cache: "no-cache" });
  if (!res.ok) return;
  const html = await res.clone().text();
  await cache.put(path, res);
  const urls = new Set(html.match(/\/_next\/static\/[^"'\\\s<>)]+/g) ?? []);
  await Promise.all(
    [...urls].map(async (u) => {
      if (await cache.match(u)) return;
      const asset = await fetch(u);
      if (!asset.ok) return;
      // CSS から参照されるフォントも保存する
      if (u.includes(".css")) {
        const css = await asset.clone().text();
        const base = new URL(u, self.location.origin);
        const refs = [...css.matchAll(/url\(["']?([^"')]+\.woff2)["']?\)/g)];
        await Promise.allSettled(refs.map((m) => cache.add(new URL(m[1], base).href)));
      }
      await cache.put(u, asset);
    })
  );
}

self.addEventListener("install", (event) => {
  event.waitUntil(
    (async () => {
      const cache = await caches.open(CACHE);
      await Promise.allSettled([
        ...PAGES.map((p) => cachePage(cache, p)),
        cache.addAll(ASSETS),
      ]);
      await self.skipWaiting();
    })()
  );
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    (async () => {
      const keys = await caches.keys();
      await Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k)));
      await self.clients.claim();
    })()
  );
});

self.addEventListener("fetch", (event) => {
  const { request } = event;
  if (request.method !== "GET") return;
  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return;

  if (request.mode === "navigate") {
    event.respondWith(
      (async () => {
        const cache = await caches.open(CACHE);
        try {
          const res = await fetch(request);
          if (res.ok) event.waitUntil(cache.put(url.pathname, res.clone()));
          return res;
        } catch {
          return (
            (await cache.match(url.pathname)) ??
            (await cache.match("/")) ??
            Response.error()
          );
        }
      })()
    );
    return;
  }

  if (url.pathname.startsWith("/_next/static/") || /\.(png|svg|ico|webmanifest)$/.test(url.pathname)) {
    event.respondWith(
      (async () => {
        const cache = await caches.open(CACHE);
        const hit = await cache.match(request);
        if (hit) return hit;
        const res = await fetch(request);
        if (res.ok) event.waitUntil(cache.put(request, res.clone()));
        return res;
      })()
    );
  }
});
