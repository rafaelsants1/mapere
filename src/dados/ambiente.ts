// Localização ao vivo (com o que ficou guardado no aparelho) e estado da rede.
import { useCallback, useEffect, useState, useSyncExternalStore } from 'react';
import {
  EVENTO_LOCALIZACAO,
  distanciaM,
  guardarPosicao,
  lerPosicao,
  localizacaoDesligada,
  usarLocalizacao,
  type Ponto,
} from '../lib/geo';

export type EstadoLocal = 'ok' | 'pedindo' | 'negada' | 'sem-suporte' | 'desconhecida';

function assinarPreferencia(aviso: () => void) {
  window.addEventListener(EVENTO_LOCALIZACAO, aviso);
  return () => window.removeEventListener(EVENTO_LOCALIZACAO, aviso);
}

/** Se a pessoa desligou "Usar minha localização" na tela 22. */
export function useLocalizacaoDesligada(): boolean {
  return useSyncExternalStore(assinarPreferencia, localizacaoDesligada, () => false);
}

export function useLocalizacao() {
  const desligada = useLocalizacaoDesligada();
  const [pos, setPos] = useState<Ponto | null>(() => lerPosicao());
  const [estado, setEstado] = useState<EstadoLocal>(() =>
    'geolocation' in navigator ? (lerPosicao() ? 'ok' : 'desconhecida') : 'sem-suporte',
  );

  const receber = useCallback((p: GeolocationPosition) => {
    if (localizacaoDesligada()) return;
    const novo = { lat: p.coords.latitude, lng: p.coords.longitude };
    setPos((velho) => (velho && distanciaM(velho, novo) < 25 ? velho : novo));
    guardarPosicao(novo.lat, novo.lng);
    setEstado('ok');
  }, []);

  // Com a permissão já dada, acompanha a posição enquanto o mapa está aberto.
  useEffect(() => {
    if (desligada || !('geolocation' in navigator) || !navigator.permissions) return;
    let id: number | null = null;
    let ativo = true;
    navigator.permissions
      .query({ name: 'geolocation' })
      .then((st) => {
        if (!ativo) return;
        if (st.state === 'denied') setEstado('negada');
        if (st.state === 'granted')
          id = navigator.geolocation.watchPosition(receber, () => {}, { enableHighAccuracy: true, maximumAge: 30_000 });
      })
      .catch(() => {});
    return () => {
      ativo = false;
      if (id != null) navigator.geolocation.clearWatch(id);
    };
  }, [receber, desligada]);

  // Pedir de novo (botão "Ligar localização" do mapa ou o interruptor da 22) religa o uso.
  const pedir = useCallback(() => {
    if (!('geolocation' in navigator)) return setEstado('sem-suporte');
    if (localizacaoDesligada()) usarLocalizacao(true);
    setEstado('pedindo');
    navigator.geolocation.getCurrentPosition(receber, () => setEstado('negada'), {
      enableHighAccuracy: true,
      timeout: 10_000,
      maximumAge: 60_000,
    });
  }, [receber]);

  if (desligada) return { pos: null, estado: 'desconhecida' as EstadoLocal, pedir };
  return { pos, estado, pedir };
}

function assinarRede(aviso: () => void) {
  window.addEventListener('online', aviso);
  window.addEventListener('offline', aviso);
  return () => {
    window.removeEventListener('online', aviso);
    window.removeEventListener('offline', aviso);
  };
}

export function useOnline(): boolean {
  return useSyncExternalStore(
    assinarRede,
    () => navigator.onLine,
    () => true,
  );
}

export function useMedia(consulta: string): boolean {
  return useSyncExternalStore(
    (aviso) => {
      const m = window.matchMedia(consulta);
      m.addEventListener('change', aviso);
      return () => m.removeEventListener('change', aviso);
    },
    () => window.matchMedia(consulta).matches,
    () => false,
  );
}
