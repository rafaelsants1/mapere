// O mapa (maplibre-gl + OpenFreeMap). Carregado sob demanda: o pacote do maplibre só baixa na aba Mapa.
// Pinos e a posição da pessoa são marcadores HTML; a rota e o raio são camadas GeoJSON.
import { useCallback, useEffect, useImperativeHandle, useRef, type Ref } from 'react';
import { AttributionControl, Map as MapaML, Marker, setWorkerUrl, type GeoJSONSource, type MapLibreEvent } from 'maplibre-gl';
import urlDoWorker from 'maplibre-gl/dist/maplibre-gl-worker.mjs?url';
import type { Feature, FeatureCollection } from 'geojson';
import 'maplibre-gl/dist/maplibre-gl.css';
import { STATUS } from '../../lib/status';
import { distanciaM, type Ponto } from '../../lib/geo';
import type { Posto } from '../../dados/postos';
import { svgStatus } from '../../ui/caminhosStatus';
import { estiloMapa } from './estiloMapa';
import { aberturaNaTela, quandoAberturaSair } from '../../lib/abertura';

// O Vite pré-empacota o maplibre e o caminho relativo do worker se perde: o endereço vai explícito.
setWorkerUrl(urlDoWorker);

export interface ControleMapa {
  aproximar(): void;
  centrar(p: Ponto, zoom?: number): void;
  /** enquadra o centro da vista e o posto mais perto dele */
  mostrarMaisPerto(): void;
  /** navegação: volta a câmera para trás da seta, que ela passa a seguir de novo */
  recentrar(): void;
}

/** Navegação curva a curva: onde a seta deve chegar (a cada posição nova) e para onde ela aponta. */
export interface Navegacao {
  alvo: Ponto;
  rumo: number;
  /** altura do cartão de baixo, para a seta ficar acima dele */
  margemBaixo: number;
}

interface Props {
  ref?: Ref<ControleMapa>;
  inicio: Ponto;
  usuario: Ponto | null;
  postos: Posto[];
  selecionadoId: string | null;
  rota: [number, number][] | null;
  raio: { centro: Ponto; km: number } | null;
  margens: { topo: number; baixo: number };
  /** com a pessoa como referência, enquadra ela e o posto escolhido; sem isso, a câmera fica onde está */
  enquadrarComUsuario: boolean;
  /** sem posto escolhido: ao chegar a lista, enquadra a pessoa e os postos mais perto dela (sem a posição, os mais
   *  perto do início); de novo quando a posição chega depois, se a pessoa ainda não mexeu no mapa */
  enquadrarPostos: boolean;
  aoSelecionar: (id: string) => void;
  aoMover?: (centro: Ponto) => void;
  /** se há pino na área útil do mapa (entre a busca e a folha); o "não" só vem com a câmera parada */
  aoVerPostos?: (algum: boolean) => void;
  /** tela de rota: enquadra a linha inteira quando ela chega (e de novo se as margens mudarem) */
  enquadrarRota?: boolean;
  /** navegação: câmera inclinada e virada para o caminho, atrás da seta que segue a pessoa */
  navegacao?: Navegacao | null;
  /** na navegação, a pessoa arrastou ou deu zoom: a câmera parou de seguir */
  aoSoltarCamera?: () => void;
  /** toque no mapa fora dos pinos */
  aoTocarMapa?: () => void;
  /** o estilo e os primeiros tiles carregaram */
  aoCarregar?: () => void;
}

// Entrada do app: enquanto a abertura está na tela, a câmera fica um pouco mais longe e os pinos esperam;
// quando ela sai, a câmera chega perto e os pinos caem um a um, do mais perto do centro para fora.
const AFASTA_ENTRADA = 0.9;
const PASSO_PINO_MS = 70;
// O livre mais perto entra na primeira vista até esta distância (mais longe, a vista ficaria pequena demais).
const LIVRE_NA_VISTA_M = 4000;
const suaveEntrada = (t: number) => 1 - (1 - t) ** 4;
const menosMovimento = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches;

// Câmera da navegação, como nos apps de mapa: perto, inclinada e com a seta no terço de baixo da tela.
const ZOOM_NAV = 17.4;
const INCLINACAO_NAV = 58;
// Cada posição nova (GPS ou prévia, uma por segundo) é alcançada em 1 s: a seta anda sem pulos.
const PASSO_NAV_MS = 1000;
const SETA =
  '<svg width="56" height="56" viewBox="0 0 56 56" aria-hidden="true"><circle cx="28" cy="28" r="26" fill="rgb(240 100 30 / 0.18)"/>' +
  '<path d="M28 8 L42 44 L28 36 L14 44 Z" fill="#F0641E" stroke="#FBF8F2" stroke-width="3.5" stroke-linejoin="round"/></svg>';

function paddingNav(m: MapaML, baixo: number) {
  return { top: Math.round(m.getContainer().clientHeight * 0.46), bottom: baixo, left: 0, right: 0 };
}

// Diferença entre dois rumos pelo lado mais curto (de 350° para 10° são +20°, não -340°).
function giro(de: number, para: number): number {
  return ((((para - de) % 360) + 540) % 360) - 180;
}

const suave = (t: number) => (t < 0.5 ? 4 * t * t * t : 1 - (-2 * t + 2) ** 3 / 2);

const VAZIO: FeatureCollection = { type: 'FeatureCollection', features: [] };

// Algum pino na área útil, entre a margem de cima (busca e chips) e a de baixo (folha)?
function algumPinoAVista(m: MapaML, postos: Posto[]): boolean {
  const { top = 0, bottom = 0 } = m.getPadding();
  const { clientWidth: largura, clientHeight: altura } = m.getContainer();
  return postos.some((p) => {
    const { x, y } = m.project([p.lng, p.lat]);
    return x >= 0 && x <= largura && y >= top && y <= altura - bottom;
  });
}

function enquadrar(m: MapaML, pontos: Ponto[], maxZoom: number, duration: number) {
  const lngs = pontos.map((p) => p.lng);
  const lats = pontos.map((p) => p.lat);
  m.fitBounds(
    [
      [Math.min(...lngs), Math.min(...lats)],
      [Math.max(...lngs), Math.max(...lats)],
    ],
    { padding: { top: 70, bottom: 50, left: 70, right: 90 }, maxZoom, duration },
  );
}

// Visão geral da rota: reta, com o norte para cima e as margens da tela; vale também ao sair da navegação,
// quando a câmera ainda está inclinada e com as margens dela.
function enquadrarVisaoGeral(m: MapaML, pontos: Ponto[], margens: { topo: number; baixo: number }, duration: number) {
  const lngs = pontos.map((p) => p.lng);
  const lats = pontos.map((p) => p.lat);
  const cam = m.cameraForBounds(
    [
      [Math.min(...lngs), Math.min(...lats)],
      [Math.max(...lngs), Math.max(...lats)],
    ],
    { padding: { top: margens.topo + 70, bottom: margens.baixo + 50, left: 70, right: 90 }, absolutePadding: true, maxZoom: 16 },
  );
  if (!cam) return;
  m.easeTo({
    center: cam.center,
    zoom: cam.zoom,
    bearing: 0,
    pitch: 0,
    padding: { top: margens.topo, bottom: margens.baixo, left: 0, right: 0 },
    duration,
  });
}

function circulo(c: Ponto, km: number): Feature {
  const pontos: [number, number][] = [];
  const dLat = km / 110.574;
  const dLng = km / (111.32 * Math.cos((c.lat * Math.PI) / 180));
  for (let i = 0; i <= 64; i++) {
    const a = (i / 64) * 2 * Math.PI;
    pontos.push([c.lng + dLng * Math.cos(a), c.lat + dLat * Math.sin(a)]);
  }
  return { type: 'Feature', properties: {}, geometry: { type: 'LineString', coordinates: pontos } };
}

// Mesmo desenho do PinoMapa (ui/controles.tsx), em DOM puro para o maplibre.
function desenharPino(el: HTMLElement, p: Posto, selecionado: boolean) {
  const s = STATUS[p.status];
  // classList, e não className: o maplibre pôs no elemento as classes do marcador (posição absoluta e âncora).
  // Sobrescrever className a cada redesenho soltava o pino do mapa ao selecionar um posto ou mudar o status.
  el.classList.add('pino', 'pino-mapa');
  el.classList.toggle('pino--selecionado', selecionado);
  el.setAttribute('aria-label', `${p.nome}, ${s.nome}`);
  el.setAttribute('aria-pressed', String(selecionado));
  el.style.zIndex = selecionado ? '3' : '1';
  el.innerHTML =
    (selecionado ? '<span class="pino-brilho"></span>' : '') +
    `<span class="pino-cabeca" style="background:${s.cor}">${svgStatus(p.status, selecionado ? 14 : 15)}${
      selecionado ? `<span class="t-chip">${s.nome}</span>` : ''
    }</span><span class="pino-cabo"></span><span class="pino-ponto"></span>`;
}

function desenharCamadas(m: MapaML, rota: [number, number][] | null, raio: { centro: Ponto; km: number } | null) {
  (m.getSource('rota') as GeoJSONSource | undefined)?.setData(
    rota && rota.length > 1 ? { type: 'Feature', properties: {}, geometry: { type: 'LineString', coordinates: rota } } : VAZIO,
  );
  (m.getSource('raio') as GeoJSONSource | undefined)?.setData(raio ? circulo(raio.centro, raio.km) : VAZIO);
}

export default function MapaBase({
  ref,
  inicio,
  usuario,
  postos,
  selecionadoId,
  rota,
  raio,
  margens,
  enquadrarComUsuario,
  enquadrarPostos,
  aoSelecionar,
  aoMover,
  aoVerPostos,
  enquadrarRota = false,
  navegacao = null,
  aoSoltarCamera,
  aoTocarMapa,
  aoCarregar,
}: Props) {
  const caixa = useRef<HTMLDivElement>(null);
  const mapa = useRef<MapaML | null>(null);
  const pinos = useRef(new Map<string, { marcador: Marker; chave: string }>());
  const voce = useRef<Marker | null>(null);
  const pronto = useRef(false);
  const ultimo = useRef({ rota, raio });
  const chamadas = useRef({ aoSelecionar, aoMover, aoVerPostos, aoSoltarCamera, aoTocarMapa, aoCarregar });
  const inicial = useRef(inicio);
  const usuarioAtual = useRef(usuario);
  const postosAtuais = useRef(postos);
  const esperaVista = useRef(0);
  // Enquadramentos automáticos: valem por mapa criado e não brigam com a câmera que a pessoa mexeu.
  const enquadrouPostos = useRef<'inicio' | 'pessoa' | null>(null);
  // Mapa criado com a abertura na tela: a primeira vista entra animada.
  const entrada = useRef(false);
  const enquadradoId = useRef<string | null>(null);
  const pessoaMexeu = useRef(false);
  // Navegação: a seta, onde ela está desenhada agora, o trecho que está andando e se a câmera a segue.
  const nav = useRef(navegacao);
  const margensAtuais = useRef(margens);
  const seta = useRef<Marker | null>(null);
  const exibido = useRef<{ lat: number; lng: number; rumo: number } | null>(null);
  const andando = useRef<{ de: { lat: number; lng: number; rumo: number }; t0: number } | null>(null);
  const seguindo = useRef(false);
  const entrando = useRef(false);

  useEffect(() => {
    ultimo.current = { rota, raio };
    chamadas.current = { aoSelecionar, aoMover, aoVerPostos, aoSoltarCamera, aoTocarMapa, aoCarregar };
    usuarioAtual.current = usuario;
    postosAtuais.current = postos;
    nav.current = navegacao;
    margensAtuais.current = margens;
  });

  // "Sim" avisa na hora; "não" espera a câmera assentar, para um enquadramento animado não piscar o aviso.
  const conferirVista = useCallback(() => {
    const m = mapa.current;
    if (!m) return;
    window.clearTimeout(esperaVista.current);
    if (algumPinoAVista(m, postosAtuais.current)) chamadas.current.aoVerPostos?.(true);
    else esperaVista.current = window.setTimeout(() => chamadas.current.aoVerPostos?.(false), 700);
  }, []);

  useImperativeHandle(ref, () => ({
    aproximar: () => {
      pessoaMexeu.current = true;
      mapa.current?.zoomIn({ duration: 250 });
    },
    centrar: (p, zoom) => {
      pessoaMexeu.current = true;
      mapa.current?.easeTo({ center: [p.lng, p.lat], zoom: zoom ?? Math.max(mapa.current.getZoom(), 14.5), duration: 600 });
    },
    mostrarMaisPerto: () => {
      const m = mapa.current;
      const lista = postosAtuais.current;
      if (!m || lista.length === 0) return;
      pessoaMexeu.current = true;
      const c = m.getCenter();
      const centro = { lat: c.lat, lng: c.lng };
      const perto = lista.reduce((a, b) => (distanciaM(centro, a) <= distanciaM(centro, b) ? a : b));
      enquadrar(m, [centro, perto], 15, 600);
    },
    recentrar: () => {
      const m = mapa.current;
      const e = exibido.current;
      const n = nav.current;
      if (!m || !e || !n) return;
      seguindo.current = true;
      entrando.current = true;
      m.once('moveend', () => (entrando.current = false));
      m.easeTo({
        center: [e.lng, e.lat],
        bearing: e.rumo,
        pitch: INCLINACAO_NAV,
        zoom: ZOOM_NAV,
        padding: paddingNav(m, n.margemBaixo),
        duration: 700,
      });
    },
  }));

  // Cria o mapa uma vez; o centro depois muda por centrar().
  useEffect(() => {
    if (!caixa.current) return;
    const c = inicial.current;
    // Mapa novo (no StrictMode o primeiro é desmontado e recriado): os enquadramentos valem de novo.
    enquadrouPostos.current = null;
    entrada.current = aberturaNaTela() && !menosMovimento();
    enquadradoId.current = null;
    pessoaMexeu.current = false;
    const m = new MapaML({
      container: caixa.current,
      style: estiloMapa,
      center: [c.lng, c.lat],
      zoom: 14.2,
      minZoom: 9,
      maxZoom: 18.5,
      attributionControl: false,
      dragRotate: false,
      pitchWithRotate: false,
      touchPitch: false,
      fadeDuration: 0,
    });
    m.touchZoomRotate.disableRotation();
    m.keyboard.disableRotation();
    m.addControl(new AttributionControl({ compact: true }), 'bottom-left');
    m.on('load', () => {
      m.addSource('raio', { type: 'geojson', data: VAZIO });
      m.addLayer({
        id: 'raio',
        type: 'line',
        source: 'raio',
        paint: { 'line-color': '#8C7F72', 'line-width': 1.5, 'line-dasharray': [2, 3] },
      });
      m.addSource('rota', { type: 'geojson', data: VAZIO });
      m.addLayer({
        id: 'rota-borda',
        type: 'line',
        source: 'rota',
        layout: { 'line-cap': 'round', 'line-join': 'round' },
        paint: { 'line-color': '#17110E', 'line-width': 10 },
      });
      m.addLayer({
        id: 'rota',
        type: 'line',
        source: 'rota',
        layout: { 'line-cap': 'round', 'line-join': 'round' },
        paint: { 'line-color': '#F0641E', 'line-width': 6 },
      });
      pronto.current = true;
      desenharCamadas(m, ultimo.current.rota, ultimo.current.raio);
      // O crédito começa aberto no modo compacto e cobre os botões: fica só o "i".
      caixa.current?.querySelector('.maplibregl-ctrl-attrib')?.classList.remove('maplibregl-compact-show');
      conferirVista();
      chamadas.current.aoCarregar?.();
    });
    // Toque no mapa: o clique num pino também chega aqui (os marcadores ficam dentro do mapa) e é ignorado.
    m.on('click', (e) => {
      if ((e.originalEvent.target as Element | null)?.closest('.maplibregl-marker')) return;
      chamadas.current.aoTocarMapa?.();
    });
    // Na navegação, arrastar ou dar zoom solta a câmera da seta (o "Recentralizar" a prende de novo).
    const soltar = (e: MapLibreEvent<unknown>) => {
      if (!e.originalEvent || !seta.current || !seguindo.current) return;
      seguindo.current = false;
      chamadas.current.aoSoltarCamera?.();
    };
    m.on('dragstart', soltar);
    m.on('zoomstart', soltar);
    m.on('moveend', (e: MapLibreEvent<unknown>) => {
      conferirVista();
      if (!e.originalEvent) return;
      pessoaMexeu.current = true;
      const centro = m.getCenter();
      chamadas.current.aoMover?.({ lat: centro.lat, lng: centro.lng });
    });
    mapa.current = m;
    const marcas = pinos.current;
    return () => {
      window.clearTimeout(esperaVista.current);
      pronto.current = false;
      marcas.clear();
      voce.current = null;
      m.remove();
      mapa.current = null;
    };
  }, [conferirVista]);

  // Margens: o centro útil fica entre a busca e a folha. A folha que aparece ou some (ou muda de altura) não
  // arrasta o mapa: com a câmera parada, o centro novo é o ponto que já está no meio da área útil nova.
  useEffect(() => {
    const m = mapa.current;
    if (!m) return;
    const atual = m.getPadding();
    if (atual.top === margens.topo && atual.bottom === margens.baixo) return;
    const novo = { top: margens.topo, bottom: margens.baixo, left: 0, right: 0 };
    if (m.isMoving() || nav.current) m.setPadding(novo);
    else {
      const caixaMapa = m.getContainer();
      const centro = m.unproject([caixaMapa.clientWidth / 2, (novo.top + caixaMapa.clientHeight - novo.bottom) / 2]);
      m.jumpTo({ center: centro, padding: novo });
    }
    conferirVista();
  }, [margens.topo, margens.baixo, conferirVista]);

  // Pinos: cria, atualiza e remove conforme a lista.
  useEffect(() => {
    const m = mapa.current;
    if (!m) return;
    const vistos = new Set<string>();
    for (const p of postos) {
      vistos.add(p.id);
      const sel = p.id === selecionadoId;
      const chave = `${p.status}|${sel}|${p.nome}`;
      const atual = pinos.current.get(p.id);
      if (atual) {
        atual.marcador.setLngLat([p.lng, p.lat]);
        if (atual.chave !== chave) {
          desenharPino(atual.marcador.getElement(), p, sel);
          atual.chave = chave;
        }
        continue;
      }
      const el = document.createElement('button');
      el.type = 'button';
      el.addEventListener('click', (ev) => {
        ev.stopPropagation();
        chamadas.current.aoSelecionar(p.id);
      });
      desenharPino(el, p, sel);
      if (entrada.current) el.classList.add('pino-espera');
      const marcador = new Marker({ element: el, anchor: 'bottom' }).setLngLat([p.lng, p.lat]).addTo(m);
      pinos.current.set(p.id, { marcador, chave });
    }
    for (const [id, { marcador }] of pinos.current) {
      if (!vistos.has(id)) {
        marcador.remove();
        pinos.current.delete(id);
      }
    }
    conferirVista();
  }, [postos, selecionadoId, conferirVista]);

  // Primeira vista sem posto escolhido: a pessoa, os 2 postos mais perto dela e o livre mais perto (o do aviso), se
  // não estiver longe; sem a posição, os 3 mais perto do início (centro de Aracaju ou do bairro). Uma vez por mapa,
  // e outra quando a posição chega depois.
  const temPessoa = usuario != null;
  useEffect(() => {
    const m = mapa.current;
    if (!m || !enquadrarPostos || postos.length === 0) return;
    const u = usuarioAtual.current;
    const fase = u ? 'pessoa' : 'inicio';
    if (enquadrouPostos.current === 'pessoa' || enquadrouPostos.current === fase) return;
    if (enquadrouPostos.current === 'inicio' && pessoaMexeu.current) return;
    const primeira = enquadrouPostos.current === null;
    enquadrouPostos.current = fase;
    const c = u ?? inicial.current;
    const ordem = [...postos].sort((a, b) => distanciaM(c, a) - distanciaM(c, b));
    const perto = ordem.slice(0, u ? 2 : 3);
    const livre = u ? ordem.find((p) => p.status === 'livre') : undefined;
    if (livre && !perto.includes(livre) && distanciaM(c, livre) <= LIVRE_NA_VISTA_M) perto.push(livre);
    enquadrar(m, u ? [u, ...perto] : perto, 15, primeira ? 0 : 700);
    if (primeira && entrada.current) {
      // Por baixo da abertura a câmera fica mais longe; quando ela sai, chega perto.
      const alvo = { center: m.getCenter(), zoom: m.getZoom() };
      m.jumpTo({ zoom: alvo.zoom - AFASTA_ENTRADA });
      quandoAberturaSair().then(() => {
        if (mapa.current === m && !pessoaMexeu.current) m.easeTo({ ...alvo, duration: 1300, easing: suaveEntrada });
      });
    }
    conferirVista();
  }, [enquadrarPostos, postos, temPessoa, conferirVista]);

  // Os pinos que chegaram com a abertura na tela esperam escondidos e caem quando ela sai, do centro para fora.
  useEffect(() => {
    const m = mapa.current;
    if (!m || !entrada.current || postos.length === 0) return;
    entrada.current = false;
    quandoAberturaSair().then(() => {
      if (mapa.current !== m) return;
      const c = m.getCenter();
      const centro = { lat: c.lat, lng: c.lng };
      const espera = [...pinos.current.values()]
        .map(({ marcador }) => {
          const { lat, lng } = marcador.getLngLat();
          return { el: marcador.getElement(), d: distanciaM(centro, { lat, lng }) };
        })
        .filter(({ el }) => el.classList.contains('pino-espera'))
        .sort((a, b) => a.d - b.d);
      espera.forEach(({ el }, i) => {
        el.style.setProperty('--atraso', `${Math.min(i, 12) * PASSO_PINO_MS + 260}ms`);
        el.classList.replace('pino-espera', 'pino-entra');
      });
      window.setTimeout(() => espera.forEach(({ el }) => el.classList.remove('pino-entra')), 2000);
    });
  }, [postos]);

  // Você está aqui.
  useEffect(() => {
    const m = mapa.current;
    if (!m) return;
    if (!usuario) {
      voce.current?.remove();
      voce.current = null;
      return;
    }
    if (!voce.current) {
      const el = document.createElement('div');
      el.className = 'ponto-usuario';
      el.setAttribute('role', 'img');
      el.setAttribute('aria-label', 'Você está aqui');
      el.innerHTML = '<span></span>';
      voce.current = new Marker({ element: el }).setLngLat([usuario.lng, usuario.lat]).addTo(m);
    } else voce.current.setLngLat([usuario.lng, usuario.lat]);
  }, [usuario]);

  // Posto escolhido: enquadra a pessoa e o posto entre a busca e a folha quando o posto muda.
  // A folha costuma mudar de altura logo depois, e o setPadding (um jumpTo) corta a animação: com as margens
  // novas, enquadra de novo o mesmo posto, desde que a pessoa não tenha mexido no mapa nesse meio-tempo.
  const alvo = postos.find((p) => p.id === selecionadoId) ?? null;
  const alvoLat = alvo?.lat;
  const alvoLng = alvo?.lng;
  const temUsuario = usuario != null;
  useEffect(() => {
    const m = mapa.current;
    if (!m || alvoLat == null || alvoLng == null) return;
    const u = usuarioAtual.current;
    if (!enquadrarComUsuario || !u) return;
    if (enquadradoId.current === selecionadoId && pessoaMexeu.current) return;
    enquadradoId.current = selecionadoId;
    pessoaMexeu.current = false;
    // Depois de enquadrar um posto escolhido, o enquadramento automático da primeira vista não volta.
    enquadrouPostos.current = 'pessoa';
    enquadrar(m, [u, { lat: alvoLat, lng: alvoLng }], 16, 600);
  }, [selecionadoId, alvoLat, alvoLng, temUsuario, enquadrarComUsuario, margens.topo, margens.baixo]);

  // Tela de rota: a linha toda à vista, do ponto de partida ao posto. Depois que a pessoa mexe no mapa
  // (arrastar, zoom, "Centralizar em mim"), a rota que se atualiza no caminho não puxa mais a câmera.
  // Na navegação a câmera é dela; ao sair, a rota inteira volta a ser enquadrada, reta e com o norte para cima.
  const navAtiva = navegacao != null;
  useEffect(() => {
    const m = mapa.current;
    if (!m || navAtiva || !enquadrarRota || !rota || rota.length < 2 || pessoaMexeu.current) return;
    // Saindo da navegação, a caixa do mapa acabou de encolher (tela cheia → metade): o maplibre só percebe no
    // próximo quadro, e o enquadramento sairia com o tamanho antigo.
    m.resize();
    enquadrarVisaoGeral(
      m,
      rota.map(([lng, lat]) => ({ lat, lng })),
      { topo: margens.topo, baixo: margens.baixo },
      m.getPitch() > 0 ? 1000 : 600,
    );
  }, [enquadrarRota, rota, margens.topo, margens.baixo, navAtiva]);

  // Navegação: entra com a câmera descendo para trás da seta (a "mudança de câmera" do Iniciar) e, a cada
  // quadro, leva a seta da posição anterior à nova; seguindo, a câmera vai junto, virada para o caminho.
  useEffect(() => {
    const m = mapa.current;
    const n = nav.current;
    if (!m || !navAtiva || !n) return;
    // A caixa do mapa acabou de virar tela cheia: mede antes de mover a câmera.
    m.resize();
    const el = document.createElement('div');
    el.className = 'seta-navegacao';
    el.setAttribute('role', 'img');
    el.setAttribute('aria-label', 'Você');
    el.innerHTML = SETA;
    const s = new Marker({ element: el, rotationAlignment: 'map', pitchAlignment: 'map' })
      .setLngLat([n.alvo.lng, n.alvo.lat])
      .setRotation(n.rumo)
      .addTo(m);
    seta.current = s;
    exibido.current = { lat: n.alvo.lat, lng: n.alvo.lng, rumo: n.rumo };
    andando.current = null;
    seguindo.current = true;
    entrando.current = true;
    const fimEntrada = () => (entrando.current = false);
    m.once('moveend', fimEntrada);
    const reduzir = matchMedia('(prefers-reduced-motion: reduce)').matches;
    m.easeTo({
      center: [n.alvo.lng, n.alvo.lat],
      bearing: n.rumo,
      pitch: INCLINACAO_NAV,
      zoom: ZOOM_NAV,
      padding: paddingNav(m, n.margemBaixo),
      duration: reduzir ? 0 : 1800,
      easing: suave,
    });
    let quadro = 0;
    const passo = (agora: number) => {
      const a = andando.current;
      const e = exibido.current;
      const alvo = nav.current;
      if (a && e && alvo) {
        const k = Math.min(1, (agora - a.t0) / PASSO_NAV_MS);
        e.lat = a.de.lat + (alvo.alvo.lat - a.de.lat) * k;
        e.lng = a.de.lng + (alvo.alvo.lng - a.de.lng) * k;
        e.rumo = (a.de.rumo + giro(a.de.rumo, alvo.rumo) * k + 360) % 360;
        s.setLngLat([e.lng, e.lat]).setRotation(e.rumo);
        if (seguindo.current && !entrando.current) m.jumpTo({ center: [e.lng, e.lat], bearing: e.rumo });
        if (k >= 1) andando.current = null;
      }
      quadro = requestAnimationFrame(passo);
    };
    quadro = requestAnimationFrame(passo);
    return () => {
      cancelAnimationFrame(quadro);
      m.off('moveend', fimEntrada);
      s.remove();
      seta.current = null;
      exibido.current = null;
      andando.current = null;
      seguindo.current = false;
      entrando.current = false;
      // Saindo da navegação, a visão geral enquadra a rota de novo (efeito acima).
      pessoaMexeu.current = false;
    };
  }, [navAtiva]);

  // Posição nova: a seta parte de onde está desenhada agora e chega lá em PASSO_NAV_MS.
  const alvoNavLat = navegacao?.alvo.lat;
  const alvoNavLng = navegacao?.alvo.lng;
  const rumoNav = navegacao?.rumo;
  useEffect(() => {
    const e = exibido.current;
    if (!e || alvoNavLat == null || alvoNavLng == null || rumoNav == null) return;
    if (e.lat === alvoNavLat && e.lng === alvoNavLng && e.rumo === rumoNav) return;
    andando.current = { de: { ...e }, t0: performance.now() };
  }, [alvoNavLat, alvoNavLng, rumoNav]);

  // Sem posto com os filtros: mostra o raio da busca inteiro.
  const raioLat = raio?.centro.lat;
  const raioLng = raio?.centro.lng;
  const raioKm = raio?.km;
  useEffect(() => {
    const m = mapa.current;
    if (!m || raioLat == null || raioLng == null || !raioKm) return;
    const dLat = raioKm / 110.574;
    const dLng = raioKm / (111.32 * Math.cos((raioLat * Math.PI) / 180));
    m.fitBounds(
      [
        [raioLng - dLng, raioLat - dLat],
        [raioLng + dLng, raioLat + dLat],
      ],
      { padding: 16, duration: 600 },
    );
  }, [raioLat, raioLng, raioKm]);

  // Rota e raio.
  useEffect(() => {
    if (mapa.current && pronto.current) desenharCamadas(mapa.current, rota, raio);
  }, [rota, raio]);

  return <div ref={caixa} className="mapa-base" />;
}
