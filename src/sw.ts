/// <reference lib="webworker" />
// Service worker do Mapere (vite-plugin-pwa, estratégia injectManifest).
// - Precache do app: abre offline e em qualquer rota (o index.html responde a toda navegação).
// - Tiles, estilo, fontes e sprites do OpenFreeMap: StaleWhileRevalidate, com limite de entradas.
// - RPCs públicas do Supabase feitas por GET: NetworkFirst, para o mapa abrir sem rede.
// - Push (migrações 11_web_push e 12): o trigger enviar_push_alerta chama a Edge Function
//   enviar-push, que manda { titulo, corpo, url, tag }. Aqui ele vira notificação, e o toque
//   abre a url (/posto/:id).
import { CacheableResponsePlugin } from 'workbox-cacheable-response';
import { clientsClaim } from 'workbox-core';
import { ExpirationPlugin } from 'workbox-expiration';
import { cleanupOutdatedCaches, createHandlerBoundToURL, precacheAndRoute } from 'workbox-precaching';
import { NavigationRoute, registerRoute } from 'workbox-routing';
import { NetworkFirst, StaleWhileRevalidate } from 'workbox-strategies';

declare let self: ServiceWorkerGlobalScope;

// Versão nova assume na hora (registerType autoUpdate no vite.config.ts).
self.skipWaiting();
clientsClaim();

precacheAndRoute(self.__WB_MANIFEST);
cleanupOutdatedCaches();

// App de página única: toda navegação recebe o index.html do precache,
// menos a de um arquivo (caminho com extensão, como /icons/icone-1024.png).
registerRoute(new NavigationRoute(createHandlerBoundToURL('index.html'), { denylist: [/\/[^/]+\.[^/]+$/] }));

// Mapa: o OpenFreeMap não tem SLA, então o que já foi visto fica guardado.
registerRoute(
  ({ url }) => url.origin === 'https://tiles.openfreemap.org',
  new StaleWhileRevalidate({
    cacheName: 'mapa-tiles',
    plugins: [
      new CacheableResponsePlugin({ statuses: [200] }),
      new ExpirationPlugin({ maxEntries: 800, maxAgeSeconds: 30 * 24 * 60 * 60, purgeOnQuotaError: true }),
    ],
  }),
);

// RPCs com dado público, iguais para qualquer conta. O Cache API só guarda GET:
// os hooks precisam chamar supabase.rpc(nome, args, { get: true }).
// postos_proximos com p_so_compativeis=true depende do carro da conta e não entra no cache.
const RPCS_PUBLICAS = new Set(['postos_proximos', 'historico_checkins', 'relatos_recentes']);
registerRoute(
  ({ url }) => {
    if (!url.hostname.endsWith('.supabase.co') || !url.pathname.startsWith('/rest/v1/rpc/')) return false;
    const nome = url.pathname.slice('/rest/v1/rpc/'.length);
    return RPCS_PUBLICAS.has(nome) && url.searchParams.get('p_so_compativeis') !== 'true';
  },
  new NetworkFirst({
    cacheName: 'rpcs',
    networkTimeoutSeconds: 4,
    plugins: [
      new CacheableResponsePlugin({ statuses: [200] }),
      new ExpirationPlugin({ maxEntries: 60, maxAgeSeconds: 24 * 60 * 60 }),
    ],
  }),
);

// ---- Push ----

type MensagemPush = { titulo?: string; corpo?: string; url?: string; tag?: string };
// renotify (Chrome/Android) não está no NotificationOptions do TypeScript.
type OpcoesNotificacao = NotificationOptions & { renotify?: boolean };

function lerMensagem(dados: PushMessageData | null): MensagemPush {
  if (!dados) return {};
  try {
    return dados.json() as MensagemPush;
  } catch {
    return { corpo: dados.text() };
  }
}

// Só caminhos do próprio app; qualquer outra coisa abre o início.
function caminhoSeguro(url: unknown): string {
  if (typeof url !== 'string' || !url.startsWith('/') || url.startsWith('//')) return '/';
  return url;
}

self.addEventListener('push', (evento) => {
  const msg = lerMensagem(evento.data);
  const opcoes: OpcoesNotificacao = {
    body: msg.corpo ?? '',
    icon: '/icons/icone-192.png',
    badge: '/icons/selo-notificacao.png',
    lang: 'pt-BR',
    // Mesma tag por posto: a notificação nova substitui a anterior e toca de novo.
    tag: msg.tag,
    renotify: Boolean(msg.tag),
    data: { url: caminhoSeguro(msg.url) },
  };
  // O iOS e o Chrome exigem uma notificação visível para cada push.
  evento.waitUntil(self.registration.showNotification(msg.titulo || 'Mapere', opcoes));
});

self.addEventListener('notificationclick', (evento) => {
  evento.notification.close();
  const destino = new URL(caminhoSeguro(evento.notification.data?.url), self.location.origin).href;

  evento.waitUntil(
    (async () => {
      const janelas = await self.clients.matchAll({ type: 'window', includeUncontrolled: true });
      const aberta = janelas.find((j) => new URL(j.url).origin === self.location.origin);
      if (aberta) {
        await aberta.focus();
        if (aberta.url === destino) return;
        try {
          // navigate só funciona em janela controlada por este SW.
          await aberta.navigate(destino);
          return;
        } catch {
          // segue para abrir uma janela nova
        }
      }
      await self.clients.openWindow(destino);
    })(),
  );
});

// O navegador trocou a inscrição (raro; o Firefox faz). Inscreve de novo com a mesma chave;
// o app grava o endpoint novo no banco ao abrir (sincronizarPush em src/lib/push.ts),
// porque o SW não tem a sessão da conta para chamar registrar_push.
// A especificação deixa oldSubscription vir nulo: aí vale a chave do build.
type EventoTrocaInscricao = ExtendableEvent & { oldSubscription?: PushSubscription | null };
self.addEventListener('pushsubscriptionchange', (e) => {
  const evento = e as EventoTrocaInscricao;
  const chave = evento.oldSubscription?.options.applicationServerKey ?? import.meta.env.VITE_VAPID_PUBLIC_KEY;
  if (!chave) return;
  evento.waitUntil(self.registration.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: chave }));
});
