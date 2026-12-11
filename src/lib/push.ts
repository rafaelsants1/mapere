// Web Push deste aparelho: pedir permissão, inscrever, gravar no banco e desligar.
// O banco já está pronto (migrações 11_web_push e 12): registrar_push grava a inscrição da
// conta logada, e o trigger de alerta manda o push pela Edge Function enviar-push.
// Quem usa: as telas 18 (Notificação) e 19 (Ajustes) da Fase 3. Aqui não há tela.
import { supabase } from './supabase';

const CHAVE_VAPID = import.meta.env.VITE_VAPID_PUBLIC_KEY;

export type EstadoPush = 'sem-suporte' | 'precisa-instalar' | 'bloqueado' | 'desligado' | 'ligado';

// iPhone e iPad só recebem push com o app aberto pela Tela de Início (iOS 16.4+).
export function precisaInstalar(): boolean {
  const ios =
    /iPad|iPhone|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
  const instalado =
    window.matchMedia('(display-mode: standalone)').matches ||
    (navigator as Navigator & { standalone?: boolean }).standalone === true;
  return ios && !instalado;
}

function suportado(): boolean {
  return Boolean(CHAVE_VAPID) && 'serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window;
}

async function inscricaoAtual(): Promise<PushSubscription | null> {
  const registro = await navigator.serviceWorker.getRegistration();
  return (await registro?.pushManager.getSubscription()) ?? null;
}

export async function estadoPush(): Promise<EstadoPush> {
  if (precisaInstalar()) return 'precisa-instalar';
  if (!suportado()) return 'sem-suporte';
  if (Notification.permission === 'denied') return 'bloqueado';
  if (Notification.permission !== 'granted') return 'desligado';
  return (await inscricaoAtual()) ? 'ligado' : 'desligado';
}

// Chamar direto no toque do botão: o Safari só mostra o pedido de permissão vindo de um gesto.
// Precisa de sessão (registrar_push grava para auth.uid()).
export async function ativarPush(): Promise<EstadoPush> {
  if (precisaInstalar()) return 'precisa-instalar';
  if (!suportado() || !CHAVE_VAPID) return 'sem-suporte';

  const permissao = await Notification.requestPermission();
  if (permissao === 'denied') return 'bloqueado';
  if (permissao !== 'granted') return 'desligado';

  const registro = await navigator.serviceWorker.ready;
  const chave = base64UrlParaBytes(CHAVE_VAPID);
  let inscricao = await registro.pushManager.getSubscription();
  // Inscrição feita com outra chave VAPID não recebe mais nada: refaz.
  if (inscricao && !mesmosBytes(inscricao.options.applicationServerKey, chave)) {
    await inscricao.unsubscribe();
    inscricao = null;
  }
  inscricao ??= await registro.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: chave });
  await gravar(inscricao);
  return 'ligado';
}

// Ao abrir o app com sessão: regrava a inscrição deste aparelho (o endpoint pode ter mudado).
export async function sincronizarPush(): Promise<void> {
  if (!suportado() || Notification.permission !== 'granted') return;
  const { data } = await supabase.auth.getSession();
  if (!data.session) return;
  const inscricao = await inscricaoAtual();
  if (inscricao) await gravar(inscricao);
}

// Desliga o push só deste aparelho (Ajustes, e antes de sair da conta).
// Apaga no banco primeiro: se falhar, o aparelho continua inscrito e o estado fica coerente.
export async function desativarPush(): Promise<void> {
  if (!('serviceWorker' in navigator)) return;
  const inscricao = await inscricaoAtual();
  if (!inscricao) return;
  const { error } = await supabase.from('push_inscricao').delete().eq('endpoint', inscricao.endpoint);
  if (error) throw error;
  await inscricao.unsubscribe();
}

async function gravar(inscricao: PushSubscription): Promise<void> {
  const { endpoint, keys } = inscricao.toJSON();
  if (!endpoint || !keys?.p256dh || !keys.auth) throw new Error('Inscrição de push incompleta');
  const { error } = await supabase.rpc('registrar_push', {
    p_endpoint: endpoint,
    p_p256dh: keys.p256dh,
    p_auth: keys.auth,
    p_user_agent: navigator.userAgent,
  });
  if (error) throw error;
}

function base64UrlParaBytes(base64Url: string): Uint8Array<ArrayBuffer> {
  const base64 = (base64Url + '='.repeat((4 - (base64Url.length % 4)) % 4)).replace(/-/g, '+').replace(/_/g, '/');
  const bruto = atob(base64);
  const bytes = new Uint8Array(new ArrayBuffer(bruto.length));
  for (let i = 0; i < bruto.length; i++) bytes[i] = bruto.charCodeAt(i);
  return bytes;
}

function mesmosBytes(a: ArrayBuffer | null, b: Uint8Array): boolean {
  if (!a || a.byteLength !== b.byteLength) return false;
  const va = new Uint8Array(a);
  return va.every((byte, i) => byte === b[i]);
}
