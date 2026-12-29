/* Service worker: roda em segundo plano, separado da página.
   - Guarda os arquivos do app para ele abrir mesmo sem internet.
   - Quando o Chrome acorda o app (periodic sync), confere se você
     está há muitos dias sem registro e mostra uma notificação. */
const VERSAO = 'evo-v8';
const ARQUIVOS = ['./', 'index.html', 'style.css', 'js/core.js', 'js/treino.js', 'js/saude.js', 'js/desafios.js', 'js/metas.js', 'js/financeiro.js', 'js/app.js',
  'manifest.webmanifest', 'icon-192.png', 'icon-512.png', 'icon-maskable-512.png'];

self.addEventListener('install', e => {
  e.waitUntil(caches.open(VERSAO).then(c => c.addAll(ARQUIVOS)));
  self.skipWaiting();
});

self.addEventListener('activate', e => {
  // apaga versões antigas e o avatar 3D que foi removido do app
  e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => (k.startsWith('evo-v') && k !== VERSAO) || k === 'evo-avatar').map(k => caches.delete(k)))));
  self.clients.claim();
});

// Primeiro tenta a internet (pega a versão nova); sem internet, usa o que está guardado
self.addEventListener('fetch', e => {
  if (e.request.method !== 'GET') return;
  e.respondWith(
    fetch(e.request, { cache: 'no-cache' }).then(r => {
      if (r.ok && new URL(e.request.url).origin === location.origin) {
        const copia = r.clone();
        caches.open(VERSAO).then(c => c.put(e.request, copia));
      }
      return r;
    }).catch(() => caches.match(e.request, { ignoreSearch: true }))
  );
});

// Data local de hoje, no formato 2026-12-21
function hoje() {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

async function conferirLembrete() {
  const c = await caches.open('evo-info');
  const r = await c.match('info');
  if (!r) return;
  const { last, days } = await r.json();
  if (!last) return;
  const [y, m, d] = last.split('-').map(Number);
  const dias = Math.round((new Date(...hoje().split('-').map((n, i) => i === 1 ? n - 1 : +n)) - new Date(y, m - 1, d)) / 864e5);
  if (dias < (days || 3)) return;
  // No máximo uma notificação por dia
  const avisado = await c.match('avisado');
  if (avisado && (await avisado.text()) === hoje()) return;
  await c.put('avisado', new Response(hoje()));
  await self.registration.showNotification('Minha evolução', {
    body: `Já faz ${dias} dias sem registro. Bora lançar o de hoje?`,
    icon: 'icon-192.png',
    badge: 'icon-192.png'
  });
}

self.addEventListener('periodicsync', e => {
  if (e.tag === 'lembrete') e.waitUntil(conferirLembrete());
});

// Tocar na notificação abre o app
self.addEventListener('notificationclick', e => {
  e.notification.close();
  e.waitUntil(self.clients.matchAll({ type: 'window' }).then(ws => ws[0] ? ws[0].focus() : self.clients.openWindow('./')));
});
