// O mapa (maplibre-gl + OpenFreeMap). Carregado sob demanda: o pacote do maplibre só baixa na aba Mapa.
// Pinos e a posição da pessoa são marcadores HTML; a rota e o raio são camadas GeoJSON.
import { useEffect, useImperativeHandle, useRef, type Ref } from 'react';
import { AttributionControl, Map as MapaML, Marker, setWorkerUrl, type GeoJSONSource, type MapLibreEvent } from 'maplibre-gl';
import urlDoWorker from 'maplibre-gl/dist/maplibre-gl-worker.mjs?url';
import type { Feature, FeatureCollection } from 'geojson';
import 'maplibre-gl/dist/maplibre-gl.css';
import { STATUS } from '../../lib/status';
import type { Ponto } from '../../lib/geo';
import type { Posto } from '../../dados/postos';
import { svgStatus } from '../../ui/caminhosStatus';
import { estiloMapa } from './estiloMapa';

// O Vite pré-empacota o maplibre e o caminho relativo do worker se perde: o endereço vai explícito.
setWorkerUrl(urlDoWorker);

export interface ControleMapa {
  aproximar(): void;
  centrar(p: Ponto, zoom?: number): void;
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
  aoSelecionar: (id: string) => void;
  aoMover?: (centro: Ponto) => void;
}

const VAZIO: FeatureCollection = { type: 'FeatureCollection', features: [] };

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
  el.className = `pino pino-mapa${selecionado ? ' pino--selecionado' : ''}`;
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
  aoSelecionar,
  aoMover,
}: Props) {
  const caixa = useRef<HTMLDivElement>(null);
  const mapa = useRef<MapaML | null>(null);
  const pinos = useRef(new Map<string, { marcador: Marker; chave: string }>());
  const voce = useRef<Marker | null>(null);
  const pronto = useRef(false);
  const ultimo = useRef({ rota, raio });
  const chamadas = useRef({ aoSelecionar, aoMover });
  const inicial = useRef(inicio);

  useEffect(() => {
    ultimo.current = { rota, raio };
    chamadas.current = { aoSelecionar, aoMover };
  });

  useImperativeHandle(ref, () => ({
    aproximar: () => mapa.current?.zoomIn({ duration: 250 }),
    centrar: (p, zoom) =>
      mapa.current?.easeTo({ center: [p.lng, p.lat], zoom: zoom ?? Math.max(mapa.current.getZoom(), 14.5), duration: 600 }),
  }));

  // Cria o mapa uma vez; o centro depois muda por centrar().
  useEffect(() => {
    if (!caixa.current) return;
    const c = inicial.current;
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
    });
    m.on('moveend', (e: MapLibreEvent<unknown>) => {
      if (!e.originalEvent) return;
      const centro = m.getCenter();
      chamadas.current.aoMover?.({ lat: centro.lat, lng: centro.lng });
    });
    mapa.current = m;
    const marcas = pinos.current;
    return () => {
      pronto.current = false;
      marcas.clear();
      voce.current = null;
      m.remove();
      mapa.current = null;
    };
  }, []);

  // Margens: o centro útil fica entre a busca e a folha.
  useEffect(() => {
    mapa.current?.setPadding({ top: margens.topo, bottom: margens.baixo, left: 0, right: 0 });
  }, [margens.topo, margens.baixo]);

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
  }, [postos, selecionadoId]);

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

  // Posto escolhido: enquadra a pessoa e o posto entre a busca e a folha (só quando o posto muda).
  const alvo = postos.find((p) => p.id === selecionadoId) ?? null;
  const alvoLat = alvo?.lat;
  const alvoLng = alvo?.lng;
  const temUsuario = usuario != null;
  const usuarioAtual = useRef(usuario);
  useEffect(() => {
    usuarioAtual.current = usuario;
  });
  useEffect(() => {
    const m = mapa.current;
    if (!m || alvoLat == null || alvoLng == null) return;
    const u = usuarioAtual.current;
    if (!enquadrarComUsuario || !u) return;
    const oeste = Math.min(u.lng, alvoLng);
    const leste = Math.max(u.lng, alvoLng);
    const sul = Math.min(u.lat, alvoLat);
    const norte = Math.max(u.lat, alvoLat);
    m.fitBounds(
      [
        [oeste, sul],
        [leste, norte],
      ],
      { padding: { top: 70, bottom: 50, left: 70, right: 90 }, maxZoom: 16, duration: 600 },
    );
  }, [selecionadoId, alvoLat, alvoLng, temUsuario, enquadrarComUsuario]);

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
