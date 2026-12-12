// Telas 14 (Permissão de localização) e 18 (Permissão de notificação): "Primeiro acesso · 1 e 2 de 2".
import { useState, type ReactNode } from 'react';
import { useLocation, useSearch } from 'wouter';
import { Bell, Clock, Heart, LocateFixed, MapPinCheck, Share, Shield, SlidersHorizontal, SquarePlus, Smartphone } from 'lucide-react';
import { Botao, ChipStatus, PinoMapa } from '../../ui/controles';
import { useToast } from '../../ui/toast';
import { ativarPush } from '../../lib/push';
import { guardarPosicao } from '../../lib/geo';
import { useSessao } from '../../dados/contextoSessao';
import { destinoSeguro } from '../../lib/rotas';

function Passos({ atual }: { atual: 1 | 2 }) {
  return (
    <div className="passos">
      <p className="t-rotulo c-secundario">Primeiro acesso · {atual} de 2</p>
      <span className="passos-pontos" aria-hidden="true">
        <span className={atual === 1 ? 'on' : ''} />
        <span className={atual === 2 ? 'on' : ''} />
      </span>
    </div>
  );
}

function Itens({ itens }: { itens: { icone: ReactNode; texto: string }[] }) {
  return (
    <ul className="itens-permissao">
      {itens.map((i) => (
        <li key={i.texto} className="item-permissao t-corpo-forte">
          {i.icone}
          {i.texto}
        </li>
      ))}
    </ul>
  );
}

// Mapa ilustrativo da 14: quadras creme, uma rua clara e três pinos.
function MapaIlustrado() {
  return (
    <div className="ilustracao-mapa" aria-hidden="true">
      <svg viewBox="0 0 346 150" preserveAspectRatio="xMidYMid slice">
        <defs>
          <pattern id="quadras" width="48" height="44" patternUnits="userSpaceOnUse" x="-14" y="-12">
            <rect x="6" y="6" width="36" height="32" rx="6" fill="#E4DACA" />
          </pattern>
        </defs>
        <rect width="346" height="150" fill="#F3EDE2" />
        <rect width="346" height="150" fill="url(#quadras)" />
        <rect y="66" width="346" height="14" fill="#FBF8F2" />
      </svg>
      <span className="ilustracao-pino" style={{ left: 190, top: 40 }}>
        <PinoMapa status="livre" selecionado />
      </span>
      <span className="ilustracao-pino" style={{ left: 60, top: 110 }}>
        <PinoMapa status="ocupado" />
      </span>
      <span className="ilustracao-pino" style={{ left: 290, top: 120 }}>
        <PinoMapa status="seminfo" />
      </span>
    </div>
  );
}

// 14 · Localização
export function PermissaoLocalizacao() {
  const [, navegar] = useLocation();
  const busca = new URLSearchParams(useSearch());
  const proximo = destinoSeguro(busca.get('depois'), '/permissoes/notificacao');
  const [pedindo, setPedindo] = useState(false);

  function permitir() {
    if (!('geolocation' in navigator)) return navegar(proximo);
    setPedindo(true);
    navigator.geolocation.getCurrentPosition(
      (p) => {
        guardarPosicao(p.coords.latitude, p.coords.longitude);
        navegar(proximo);
      },
      // Negou ou não achou: segue sem localização (o mapa abre no centro de Aracaju, tela 25).
      () => navegar(proximo),
      { enableHighAccuracy: true, timeout: 10_000, maximumAge: 60_000 },
    );
  }

  return (
    <div className="tela tela--acesso">
      <main className="tela-corpo permissao">
        <Passos atual={1} />
        <MapaIlustrado />
        <header className="bloco-titulo">
          <h1 className="t-titulo">Ver os postos perto de você</h1>
          <p className="t-corpo c-secundario">O Mapere usa sua localização para mostrar a distância e o tempo até cada posto.</p>
        </header>
        <Itens
          itens={[
            { icone: <MapPinCheck size={24} aria-hidden="true" />, texto: 'Postos mais próximos primeiro' },
            { icone: <Shield size={24} aria-hidden="true" />, texto: 'Ninguém vê onde você está' },
            { icone: <SlidersHorizontal size={24} aria-hidden="true" />, texto: 'Desligue quando quiser' },
          ]}
        />
      </main>
      <footer className="rodape-fixo">
        <Botao icone={LocateFixed} onClick={permitir} carregando={pedindo} disabled={pedindo}>
          {pedindo ? 'Procurando você…' : 'Permitir localização'}
        </Botao>
        <Botao tipo="secundario" className="botao--contorno-forte" onClick={() => navegar(proximo)} disabled={pedindo}>
          Agora não
        </Botao>
        <p className="t-apoio c-secundario rodape-nota">Sem localização, você ainda busca por endereço ou bairro.</p>
      </footer>
    </div>
  );
}

// Ilustração da 18: o aviso antigo apagado e o novo em destaque.
function AvisoIlustrado() {
  return (
    <div className="ilustracao-aviso" aria-hidden="true">
      <p className="ilustracao-aviso-antigo t-apoio">
        <Clock size={18} />
        Posto Via Expressa · Ocupado
      </p>
      <div className="ilustracao-aviso-novo">
        <Bell size={22} />
        <div>
          <p className="t-corpo-forte">Posto Via Expressa ficou livre</p>
          <p className="ilustracao-aviso-linha t-apoio c-secundario">
            <ChipStatus status="livre" />
            há 1 min · 1,2 km
          </p>
        </div>
      </div>
    </div>
  );
}

// 18 · Notificação. No iPhone sem instalar, o pedido não existe: a tela ensina a instalar.
export function PermissaoNotificacao() {
  const [, navegar] = useLocation();
  const toast = useToast();
  const { usuarioId } = useSessao();
  const [pedindo, setPedindo] = useState(false);
  const [instalar, setInstalar] = useState(false);

  async function permitir() {
    if (!usuarioId) return navegar('/', { replace: true });
    setPedindo(true);
    try {
      const estado = await ativarPush();
      if (estado === 'precisa-instalar') return setInstalar(true);
      if (estado === 'ligado') toast({ titulo: 'Alertas ligados', texto: 'Ligue o sino nos postos que você usa.' });
      if (estado === 'bloqueado')
        toast({ tipo: 'erro', titulo: 'Notificações bloqueadas', texto: 'Libere nas configurações do navegador.' });
      if (estado === 'sem-suporte')
        toast({ tipo: 'erro', titulo: 'Este navegador não recebe avisos', texto: 'Os alertas ficam na aba Alertas.' });
      navegar('/', { replace: true });
    } catch (e) {
      console.error('[Mapere] ativarPush', e);
      toast({ tipo: 'erro', titulo: 'Não deu para ligar os avisos', texto: 'Tente de novo em Perfil › Notificações.' });
      navegar('/', { replace: true });
    } finally {
      setPedindo(false);
    }
  }

  if (instalar) {
    return (
      <div className="tela tela--acesso">
        <main className="tela-corpo permissao">
          <Passos atual={2} />
          <header className="bloco-titulo">
            <h1 className="t-titulo">No iPhone, instale o Mapere primeiro</h1>
            <p className="t-corpo c-secundario">O iPhone só entrega avisos de apps abertos pela Tela de Início.</p>
          </header>
          <Itens
            itens={[
              { icone: <Share size={24} aria-hidden="true" />, texto: 'Toque em Compartilhar no Safari' },
              { icone: <SquarePlus size={24} aria-hidden="true" />, texto: 'Escolha Adicionar à Tela de Início' },
              { icone: <Smartphone size={24} aria-hidden="true" />, texto: 'Abra pelo ícone e ligue os alertas' },
            ]}
          />
        </main>
        <footer className="rodape-fixo">
          <Botao onClick={() => navegar('/', { replace: true })}>Entendi</Botao>
        </footer>
      </div>
    );
  }

  return (
    <div className="tela tela--acesso">
      <main className="tela-corpo permissao">
        <Passos atual={2} />
        <AvisoIlustrado />
        <header className="bloco-titulo">
          <h1 className="t-titulo">Saber quando o posto mudar</h1>
          <p className="t-corpo c-secundario">Ligue o alerta nos postos que você usa e receba um aviso quando o status mudar.</p>
        </header>
        <Itens
          itens={[
            { icone: <Heart size={24} aria-hidden="true" />, texto: 'Só dos postos que você escolher' },
            { icone: <Bell size={24} aria-hidden="true" />, texto: 'Um aviso por mudança, sem propaganda' },
            { icone: <SlidersHorizontal size={24} aria-hidden="true" />, texto: 'Ajuste em Perfil › Notificações' },
          ]}
        />
      </main>
      <footer className="rodape-fixo">
        <Botao icone={Bell} onClick={permitir} carregando={pedindo} disabled={pedindo}>
          {pedindo ? 'Ligando…' : 'Permitir notificações'}
        </Botao>
        <Botao tipo="secundario" className="botao--contorno-forte" onClick={() => navegar('/', { replace: true })} disabled={pedindo}>
          Agora não
        </Botao>
      </footer>
    </div>
  );
}
