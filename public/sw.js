// Service worker mínimo: hace instalable la app. No guarda nada en caché; las tareas
// siempre se leen del servidor.
self.addEventListener("install", () => self.skipWaiting());
self.addEventListener("activate", (event) => event.waitUntil(self.clients.claim()));
