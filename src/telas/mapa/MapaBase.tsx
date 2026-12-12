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

// O Vite pré-empacota o maplibre e o caminho relativo do worker se perde: o endereço vai explícito.
setWorkerUrl(urlDoWorker);

export interface ControleMapa {
  aproximar(): void;
  centrar(p: Ponto, zoom?: number): void;
  /** enquadra o centro da vista e o posto mais perto dele */
  mostrarMaisPerto(): void;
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
  /** sem a posição da pessoa: ao chegar a lista, enquadra uma vez os postos mais perto do início */
  enquadrarPostos: boolean;
  aoSelecionar: (id: string) => void;
  aoMover?: (centro: Ponto) => void;
  /** se há pino na área útil do mapa (entre a busca e a folha); o "não" só vem com a câmera parada */
  aoVerPostos?: (algum: boolean) => void;
  /** tela de rota: enquadra a linha inteira quando ela chega (e de novo se as margens mudarem) */
  enquadrarRota?: boolean;
}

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
}: Props) {
  const caixa = useRef<HTMLDivElement>(null);
  const mapa = useRef<MapaML | null>(null);
  const pinos = useRef(new Map<string, { marcador: Marker; chave: string }>());
  const voce = useRef<Marker | null>(null);
  const pronto = useRef(false);
  const ultimo = useRef({ rota, raio });
  const chamadas = useRef({ aoSelecionar, aoMover, aoVerPostos });
  const inicial = useRef(inicio);
  const usuarioAtual = useRef(usuario);
  const postosAtuais = useRef(postos);
  const esperaVista = useRef(0);
  // Enquadramentos automáticos: valem por mapa criado e não brigam com a câmera que a pessoa mexeu.
  const enquadrouPostos = useRef(false);
  const enquadradoId = useRef<string | null>(null);
  const pessoaMexeu = useRef(false);

  useEffect(() => {
    ultimo.current = { rota, raio };
    chamadas.current = { aoSelecionar, aoMover, aoVerPostos };
    usuarioAtual.current = usuario;
    postosAtuais.current = postos;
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
  }));

  // Cria o mapa uma vez; o centro depois muda por centrar().
  useEffect(() => {
    if (!caixa.current) return;
    const c = inicial.current;
    // Mapa novo (no StrictMode o primeiro é desmontado e recriado): os enquadramentos valem de novo.
    enquadrouPostos.current = false;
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
    });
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

  // Margens: o centro útil fica entre a busca e a folha.
  useEffect(() => {
    mapa.current?.setPadding({ top: margens.topo, bottom: margens.baixo, left: 0, right: 0 });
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

  // Sem a posição da pessoa, o início (centro de Aracaju ou do bairro) pode não ter posto à vista:
  // na primeira lista, enquadra os 3 postos mais perto dele, uma vez por mapa.
  useEffect(() => {
    const m = mapa.current;
    if (!m || !enquadrarPostos || enquadrouPostos.current || postos.length === 0) return;
    enquadrouPostos.current = true;
    const c = inicial.current;
    const perto = [...postos].sort((a, b) => distanciaM(c, a) - distanciaM(c, b)).slice(0, 3);
    enquadrar(m, perto, 15, 0);
    conferirVista();
  }, [enquadrarPostos, postos, conferirVista]);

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
    enquadrar(m, [u, { lat: alvoLat, lng: alvoLng }], 16, 600);
  }, [selecionadoId, alvoLat, alvoLng, temUsuario, enquadrarComUsuario, margens.topo, margens.baixo]);

  // Tela de rota: a linha toda à vista, do ponto de partida ao posto. Depois que a pessoa mexe no mapa
  // (arrastar, zoom, "Centralizar em mim"), a rota que se atualiza no caminho não puxa mais a câmera.
  useEffect(() => {
    const m = mapa.current;
    if (!m || !enquadrarRota || !rota || rota.length < 2 || pessoaMexeu.current) return;
    enquadrar(
      m,
      rota.map(([lng, lat]) => ({ lat, lng })),
      16,
      600,
    );
  }, [enquadrarRota, rota, margens.topo, margens.baixo]);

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
