// Offline support: keeps a copy of the app's pages and files so the plan can be viewed without signal.
// Pages and moves between screens: try the network first, fall back to the saved copy. Files (scripts, fonts, images): saved copy first.
// Change the number in CACHE whenever a file in public/ changes (a workout tile, say), or phones keep showing the old one.
const CACHE = "run-app-v8";
const TILES = ["intervals", "sharpener", "threshold", "tempo", "goal-pace", "time-trial", "easy", "easy-strides", "long", "race", "gym", "gym-pull", "gym-push", "gym-legs", "gym-pilates"].map((t) => `/tiles/${t}.svg`);
const SHELL = ["/", "/plan", "/plan/all", "/activities", "/progress", "/manifest.webmanifest", "/icon-192.png", ...TILES];

self.addEventListener("install", (event) => {
  event.waitUntil(caches.open(CACHE).then((c) => c.addAll(SHELL)).then(() => self.skipWaiting()));
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) => Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k))))
      .then(() => self.clients.claim()),
  );
});

self.addEventListener("fetch", (event) => {
  const req = event.request;
  const url = new URL(req.url);
  if (req.method !== "GET" || url.origin !== self.location.origin) return; // never cache database calls
  if (url.pathname.startsWith("/api/")) return; // or Garmin runs: always ask the server

  if (req.mode === "navigate") {
    event.respondWith(
      fetch(req)
        .then((res) => {
          const copy = res.clone();
          caches.open(CACHE).then((c) => c.put(req, copy));
          return res;
        })
        .catch(() => caches.match(req).then((hit) => hit || caches.match("/"))),
    );
    return;
  }

  // What Next.js fetches to move between screens: network first, like pages. A saved copy from before an update makes the
  // app reload itself on every tap.
  if (req.headers.has("RSC") || url.searchParams.has("_rsc")) {
    event.respondWith(
      fetch(req)
        .then((res) => {
          if (res.ok) {
            const copy = res.clone();
            caches.open(CACHE).then((c) => c.put(req, copy));
          }
          return res;
        })
        .catch(() => caches.match(req).then((hit) => hit || Response.error())),
    );
    return;
  }

  event.respondWith(
    caches.match(req).then(
      (hit) =>
        hit ||
        fetch(req).then((res) => {
          if (res.ok) {
            const copy = res.clone();
            caches.open(CACHE).then((c) => c.put(req, copy));
          }
          return res;
        }),
    ),
  );
});
