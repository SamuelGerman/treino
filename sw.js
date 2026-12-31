// Ao publicar mudanças, suba o número da versão.
const V = 'tos-v8';
const SHELL = ['./', './index.html', './manifest.webmanifest', './icons/icon.svg', './src/estilo.css', './fontes/archivo.woff2',
  ...['app', 'dominio', 'estado', 'timer', 'ui', 'prefs', 'dados', 'catalogo', 'analise', 'rascunho', 'coach', 'semana', 'plano', 'programa', 'lembretes', 'motor', 'local',
    ...['inicio', 'treino', 'evolucao', 'cardio', 'perfil', 'corpo', 'saude', 'ajustes', 'planejador', 'coach', 'semana', 'programa', 'lembretes', 'troca'].map(t => 'telas/' + t)].map(f => `./src/${f}.js`)];
self.addEventListener('install', e => { e.waitUntil(caches.open(V).then(c => c.addAll(SHELL.map(u => new Request(u, { cache: 'reload' })))).then(() => self.skipWaiting())); });
// Só apaga caches deste app: o domínio github.io é compartilhado com outros projetos.
self.addEventListener('activate', e => { e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k.startsWith('tos-') && k !== V).map(k => caches.delete(k)))).then(() => self.clients.claim())); });
self.addEventListener('fetch', e => {
  if (e.request.method !== 'GET' || new URL(e.request.url).origin !== location.origin) return;
  // no-cache revalida sempre, para nunca misturar módulos de versões diferentes
  e.respondWith(fetch(new Request(e.request.url, { cache: 'no-cache' })).then(r => {
    if (r.ok) { const cp = r.clone(); e.waitUntil(caches.open(V).then(c => c.put(e.request, cp))); }
    return r;
  }).catch(() => caches.match(e.request).then(r => r || (e.request.mode === 'navigate' ? caches.match('./index.html') : Response.error()))));
});
self.addEventListener('notificationclick', e => { e.notification.close(); e.waitUntil(self.clients.matchAll({ type: 'window' }).then(c => c.length ? c[0].focus() : self.clients.openWindow('./'))); });
