// Estilo do mapa nas cores do mapa ilustrativo do Figma (quadras creme, ruas claras), sobre os
// vetores do OpenFreeMap (esquema OpenMapTiles). Sem chave e sem cota; os tiles ficam no cache do SW.
import type { StyleSpecification } from 'maplibre-gl';

// Cores medidas no mapa ilustrativo da tela 01: quadra #E3D9C8, rua creme, avenida creme-claro.
const QUADRA = '#E3D9C8';
const RUA = '#F3EDE2';
const RUA_GRANDE = '#FBF8F2';
const CONTORNO_RUA = '#D6CAB5';
const PREDIO = '#DCD1BE';
const VERDE = '#D9D9C0';
const AGUA = '#C6D3D0';
const TEXTO = '#8C7F72';
const TEXTO_FORTE = '#5E554C';

// Largura das ruas por zoom (px), parecida com o desenho do Figma no zoom da cidade.
const largura = (base: number) =>
  ['interpolate', ['exponential', 1.6], ['zoom'], 12, base * 0.4, 14, base, 16, base * 3, 18, base * 9] as unknown as number;

export const estiloMapa: StyleSpecification = {
  version: 8,
  glyphs: 'https://tiles.openfreemap.org/fonts/{fontstack}/{range}.pbf',
  sources: {
    omt: { type: 'vector', url: 'https://tiles.openfreemap.org/planet' },
  },
  layers: [
    { id: 'fundo', type: 'background', paint: { 'background-color': QUADRA } },
    { id: 'verde', type: 'fill', source: 'omt', 'source-layer': 'park', paint: { 'fill-color': VERDE } },
    {
      id: 'cobertura',
      type: 'fill',
      source: 'omt',
      'source-layer': 'landcover',
      filter: ['in', ['get', 'class'], ['literal', ['grass', 'wood', 'farmland']]],
      paint: { 'fill-color': VERDE, 'fill-opacity': 0.7 },
    },
    { id: 'agua', type: 'fill', source: 'omt', 'source-layer': 'water', paint: { 'fill-color': AGUA } },
    {
      id: 'predios',
      type: 'fill',
      source: 'omt',
      'source-layer': 'building',
      minzoom: 15,
      paint: { 'fill-color': PREDIO, 'fill-opacity': ['interpolate', ['linear'], ['zoom'], 15, 0, 16, 0.8] },
    },
    {
      id: 'ruas-contorno',
      type: 'line',
      source: 'omt',
      'source-layer': 'transportation',
      filter: ['in', ['get', 'class'], ['literal', ['motorway', 'trunk', 'primary', 'secondary', 'tertiary', 'minor', 'service']]],
      layout: { 'line-cap': 'round', 'line-join': 'round' },
      paint: { 'line-color': CONTORNO_RUA, 'line-width': largura(5), 'line-gap-width': 0, 'line-opacity': 0.6 },
    },
    {
      id: 'ruas',
      type: 'line',
      source: 'omt',
      'source-layer': 'transportation',
      filter: ['in', ['get', 'class'], ['literal', ['minor', 'service', 'tertiary']]],
      layout: { 'line-cap': 'round', 'line-join': 'round' },
      paint: { 'line-color': RUA, 'line-width': largura(4) },
    },
    {
      id: 'avenidas',
      type: 'line',
      source: 'omt',
      'source-layer': 'transportation',
      filter: ['in', ['get', 'class'], ['literal', ['motorway', 'trunk', 'primary', 'secondary']]],
      layout: { 'line-cap': 'round', 'line-join': 'round' },
      paint: { 'line-color': RUA_GRANDE, 'line-width': largura(6) },
    },
    {
      id: 'nomes-ruas',
      type: 'symbol',
      source: 'omt',
      'source-layer': 'transportation_name',
      minzoom: 15,
      layout: {
        'symbol-placement': 'line',
        'text-field': ['coalesce', ['get', 'name:pt'], ['get', 'name']],
        'text-font': ['Noto Sans Regular'],
        'text-size': 11,
      },
      paint: { 'text-color': TEXTO, 'text-halo-color': RUA, 'text-halo-width': 1.5 },
    },
    {
      id: 'bairros',
      type: 'symbol',
      source: 'omt',
      'source-layer': 'place',
      filter: ['in', ['get', 'class'], ['literal', ['suburb', 'neighbourhood', 'quarter']]],
      minzoom: 12,
      layout: {
        'text-field': ['coalesce', ['get', 'name:pt'], ['get', 'name']],
        'text-font': ['Noto Sans Bold'],
        'text-size': 12,
        'text-transform': 'uppercase',
        'text-letter-spacing': 0.06,
      },
      paint: { 'text-color': TEXTO_FORTE, 'text-opacity': 0.75, 'text-halo-color': QUADRA, 'text-halo-width': 1.5 },
    },
  ],
};
