/// <reference lib="webworker" />
import { precacheAndRoute, cleanupOutdatedCaches, matchPrecache } from 'workbox-precaching';
import type { PrecacheEntry } from 'workbox-precaching';

declare let self: ServiceWorkerGlobalScope;

// Ativa a limpeza de caches antigos
cleanupOutdatedCaches();

// O index.html precisa ficar FORA do precache. O Workbox resolve "/" para
// "index.html" (directoryIndex) e passaria a servir o HTML do cache (cache-first),
// enquanto as demais rotas vão para a rede. Um HTML antigo cacheado aponta para
// assets que já não existem e deixa a tela branca só na rota inicial "/".
const isIndexHtml = (entry: string | PrecacheEntry) => {
    const url = typeof entry === 'string' ? entry : entry.url;
    return /(^|\/)index\.html(\?|$)/i.test(url);
};

const precacheManifest = (self.__WB_MANIFEST || []).filter((entry) => !isIndexHtml(entry));

// Injeção do manifesto de precache do Vite (sem index.html)
precacheAndRoute(precacheManifest);

const CACHE_NAME = 'zelote-cache-v9';
const OFFLINE_URL = '/offline.html';

// Tipos de recursos que queremos cachear agressivamente (Cache First)
const cacheFirstTypes = ['font', 'image'];

// Assume o controle o quanto antes: evita que um SW antigo (com HTML antigo em
// cache) continue ativo no PWA instalado por tempo indeterminado.
self.addEventListener('install', () => {
    void self.skipWaiting();
});

// Ativação e limpeza de cache manual (preserva caches do Workbox precache)
self.addEventListener('activate', (event) => {
    event.waitUntil(
        caches.keys().then((cacheNames) => {
            return Promise.all(
                cacheNames.map((cacheName) => {
                    if (cacheName !== CACHE_NAME && !cacheName.startsWith('workbox-')) {
                        return caches.delete(cacheName);
                    }
                    return null;
                })
            );
        }).then(() => {
            self.clients.claim();
        })
    );
});

// Fetch event: Estratégia de cache
self.addEventListener('fetch', (event) => {
    const url = new URL(event.request.url);
    const request = event.request;

    // Ignorar requisições de API e externos (exceto fontes)
    if (!url.protocol.startsWith('http') || (url.origin !== location.origin && !url.origin.includes('fonts'))) {
        return;
    }

    // Cache First para imagens e fontes (apenas respostas válidas)
    if (cacheFirstTypes.includes(request.destination)) {
        event.respondWith(
            caches.match(request).then(response => {
                return response || fetch(request).then(fetchResponse => {
                    if (fetchResponse && fetchResponse.ok) {
                        const clone = fetchResponse.clone();
                        caches.open(CACHE_NAME).then(cache => {
                            cache.put(request, clone);
                        });
                    }
                    return fetchResponse;
                });
            })
        );
        return;
    }

    // Navegação é sempre Network-First (inclusive "/"): o HTML nunca vem do
    // precache, só da rede; offline cai no offline.html.
    if (request.mode === 'navigate') {
        event.respondWith(
            fetch(request).catch(async () => {
                const offline = await matchPrecache(OFFLINE_URL)
                    || await caches.match(OFFLINE_URL);
                return offline || new Response(
                    '<!doctype html><html lang="pt-BR"><meta charset="utf-8"><title>Zelote</title><body style="font-family:system-ui;display:grid;place-items:center;min-height:100vh"><p>Sem conexão. Tente novamente.</p></body></html>',
                    { status: 503, headers: { 'Content-Type': 'text/html; charset=utf-8' } }
                );
            })
        );
        return;
    }
});

// --- PUSH NOTIFICATIONS SUPPORT ---
self.addEventListener('push', (event) => {
    if (!event.data) return;

    try {
        const data = event.data.json();
        const title = data.title || 'Zelote Notificação';

        const options = {
            body: data.body || 'Nova atualização disponível.',
            icon: '/icons/icon.svg',
            badge: '/icons/icon.svg',
            vibrate: [100, 50, 100],
            data: {
                url: data.url || '/'
            },
            actions: [
                { action: 'open', title: 'Ver Detalhes' }
            ]
        };

        event.waitUntil(
            self.registration.showNotification(title, options)
        );
    } catch (error) {
        console.error('Erro ao processar push:', error);
    }
});

self.addEventListener('notificationclick', (event) => {
    event.notification.close();
    const rawUrl = event.notification.data?.url || '/';
    // Sanitiza e normaliza para a URL absoluta do domínio da aplicação
    const targetUrl = new URL(rawUrl.startsWith('/') ? rawUrl : '/', self.location.origin).href;

    event.waitUntil(
        self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then((windowClients) => {
            for (const client of windowClients) {
                if (client.url === targetUrl && 'focus' in client) {
                    return client.focus();
                }
            }
            if (self.clients.openWindow) {
                return self.clients.openWindow(targetUrl);
            }
        })
    );
});

// Listener vital para o prompt de atualização
self.addEventListener('message', (event) => {
    if (event.data && event.data.type === 'SKIP_WAITING') {
        self.skipWaiting();
    }
});
