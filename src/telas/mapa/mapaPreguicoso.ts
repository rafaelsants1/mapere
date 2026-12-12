// O mapa (maplibre) chega sob demanda. Um só lazy para o app inteiro: depois da primeira carga, o Mapa e a
// Rota desenham o mapa na hora, sem passar pelo fundo provisório (que a transição de tela fotografaria).
import { lazy } from 'react';

export const MapaBase = lazy(() => import('./MapaBase'));
