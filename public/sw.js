// Service worker de Bolivia Market.
// - Archivos fijos de la app (/_next/static, iconos): se guardan para
//   abrir mas rapido.
// - Paginas y datos: siempre desde internet (nunca se guarda informacion
//   privada en el celular). Sin conexion se muestra /sin-conexion.
const VERSION = "bm-1";
const OFFLINE = "/sin-conexion";

self.addEventListener("install", event => {
  event.waitUntil(
    caches.open(VERSION).then(c => c.add(new Request(OFFLINE, { cache: "reload" })))
  );
  self.skipWaiting();
});

self.addEventListener("activate", event => {
  event.waitUntil(
    caches.keys()
      .then(claves => Promise.all(claves.filter(k => k !== VERSION).map(k => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener("fetch", event => {
  const { request } = event;
  if (request.method !== "GET") return;
  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return;

  if (request.mode === "navigate") {
    event.respondWith(fetch(request).catch(() => caches.match(OFFLINE)));
    return;
  }

  if (url.pathname.startsWith("/_next/static/") || url.pathname.startsWith("/iconos/")) {
    event.respondWith(
      caches.open(VERSION).then(async c => {
        const guardado = await c.match(request);
        if (guardado) return guardado;
        const respuesta = await fetch(request);
        if (respuesta.ok) c.put(request, respuesta.clone());
        return respuesta;
      })
    );
  }
});
