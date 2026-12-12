// Tela 09 · Perfil (com o toast 09B, mostrado pela 31 ao salvar) e Perfil › Aparência (tema).
import { useEffect, useState, type ReactNode } from 'react';
import { Link, useLocation } from 'wouter';
import { Bell, Car, ChevronRight, Info, LogOut, Moon, Plug, Shield, type LucideIcon } from 'lucide-react';
import { Opcao } from '../../ui/controles';
import { NavegacaoInferior, Topo } from '../../ui/estrutura';
import { useToast } from '../../ui/toast';
import { useSessao } from '../../dados/contextoSessao';
import { apelidoDoCarro, useVeiculo } from '../../dados/veiculo';
import { useContribuicoes } from '../../dados/perfil';
import { supabase } from '../../lib/supabase';
import { juntarPlugues } from '../../lib/plugues';
import { estadoPush } from '../../lib/push';
import { NOME_TEMA, mudarTema, useTema, type Tema } from '../../lib/tema';
import { mensagemDeErro } from '../../lib/erros';
import { SemConta } from '../conta/Favoritos';
import '../conta/conta.css';
import './perfil.css';

export function LinhaMenu({
  href,
  icone: I,
  nome,
  valor,
  apoio,
  perigo = false,
}: {
  href: string;
  icone: LucideIcon;
  nome: string;
  valor?: string;
  apoio?: string;
  perigo?: boolean;
}) {
  const externo = href.startsWith('http');
  const conteudo: ReactNode = (
    <>
      <I size={22} strokeWidth={2} aria-hidden="true" />
      <span className="menu-texto">
        <span className="t-corpo-forte">{nome}</span>
        {apoio && <span className="t-apoio c-secundario">{apoio}</span>}
      </span>
      {valor && <span className="t-apoio c-secundario">{valor}</span>}
      <ChevronRight size={20} strokeWidth={2} aria-hidden="true" />
    </>
  );
  const classe = `menu-linha${perigo ? ' menu-linha--perigo' : ''}`;
  return externo ? (
    <a href={href} className={classe} target="_blank" rel="noopener noreferrer">
      {conteudo}
    </a>
  ) : (
    <Link href={href} className={classe}>
      {conteudo}
    </Link>
  );
}

function CartaoCarro({ usuarioId }: { usuarioId: string }) {
  const veiculo = useVeiculo(usuarioId);
  const v = veiculo.data;
  const nome = apelidoDoCarro(usuarioId) || (v?.modelo ? `${v.modelo.marca} ${v.modelo.modelo}` : v ? 'Seu carro' : null);
  return (
    <section className="cartao perfil-cartao" aria-labelledby="perfil-carro">
      <h2 id="perfil-carro" className="t-rotulo c-secundario">
        Seu carro
      </h2>
      <div className="perfil-carro">
        <span className="perfil-carro-icone" aria-hidden="true">
          <Car size={22} strokeWidth={2} />
        </span>
        <span className="perfil-carro-texto">
          {veiculo.isPending ? (
            <span className="t-subtitulo c-secundario">…</span>
          ) : nome ? (
            <>
              <span className="t-subtitulo">{nome}</span>
              <span className="t-apoio c-secundario">{juntarPlugues(v?.plugues ?? [])}</span>
            </>
          ) : (
            <>
              <span className="t-subtitulo">Nenhum carro salvo</span>
              <span className="t-apoio c-secundario">Escolha o modelo para ver só o que serve</span>
            </>
          )}
        </span>
        <Link href="/veiculo?depois=/perfil" className="link-brasa t-botao perfil-trocar">
          {nome ? 'Trocar' : 'Escolher'}
        </Link>
      </div>
      <p className="perfil-nota t-apoio c-secundario">
        <Plug size={16} strokeWidth={2} aria-hidden="true" />
        Usado para mostrar os postos compatíveis.
      </p>
    </section>
  );
}

function CartaoConfirmacoes({ usuarioId }: { usuarioId: string }) {
  const contribuicoes = useContribuicoes(usuarioId);
  const total = contribuicoes.data?.total;
  return (
    <Link href="/perfil/contribuicoes" className="cartao perfil-cartao perfil-confirmacoes">
      <span className="t-rotulo c-secundario">Suas confirmações</span>
      <span className="perfil-numero">
        <span className="t-numero numero">{total ?? '–'}</span>
        <span className="perfil-numero-texto c-secundario">{total === 1 ? 'check-in neste mês' : 'check-ins neste mês'}</span>
      </span>
      <span className="t-apoio c-secundario">Cada confirmação acende o mapa para quem vem depois.</span>
    </Link>
  );
}

export function Perfil() {
  const [, navegar] = useLocation();
  const toast = useToast();
  const { usuarioId } = useSessao();
  const tema = useTema();
  const [push, setPush] = useState<string | undefined>();
  const [saindo, setSaindo] = useState(false);

  useEffect(() => {
    if (!usuarioId) return;
    let ativo = true;
    estadoPush()
      .then((e) => ativo && setPush(e === 'ligado' ? 'Ligadas' : 'Desligadas'))
      .catch(() => ativo && setPush('Desligadas'));
    return () => {
      ativo = false;
    };
  }, [usuarioId]);

  async function sair() {
    setSaindo(true);
    const { error } = await supabase.auth.signOut();
    setSaindo(false);
    if (error) return toast({ tipo: 'erro', titulo: 'Não deu para sair', texto: mensagemDeErro(error, 'sair') });
    navegar('/perfil', { replace: true });
    toast({ titulo: 'Você saiu da conta', texto: 'Seus dados continuam guardados para a próxima vez.' });
  }

  return (
    <div className="tela tela--com-nav">
      <main className="tela-corpo conta-lista perfil">
        <header className="perfil-topo">
          <h1 className="t-titulo">Perfil</h1>
          {usuarioId && (
            <Link href="/perfil/editar" className="link-brasa t-botao">
              Editar perfil
            </Link>
          )}
        </header>

        {usuarioId ? (
          <>
            <CartaoCarro usuarioId={usuarioId} />
            <CartaoConfirmacoes usuarioId={usuarioId} />
          </>
        ) : (
          <SemConta aba="perfil" texto="Entre para salvar seu carro, confirmar o status dos postos e receber alertas." />
        )}

        <nav className="cartao menu" aria-label="Ajustes">
          {usuarioId && <LinhaMenu href="/notificacoes" icone={Bell} nome="Notificações" valor={push} />}
          <LinhaMenu href="/perfil/aparencia" icone={Moon} nome="Aparência" valor={NOME_TEMA[tema]} />
          {usuarioId && <LinhaMenu href="/perfil/privacidade" icone={Shield} nome="Privacidade" />}
          <LinhaMenu href="/perfil/sobre" icone={Info} nome="Sobre o Mapere" />
        </nav>

        {usuarioId && (
          <button type="button" className="cartao perfil-sair t-corpo-forte" onClick={sair} disabled={saindo}>
            <LogOut size={20} strokeWidth={2} aria-hidden="true" />
            Sair da conta
          </button>
        )}
      </main>
      <NavegacaoInferior ativa="perfil" />
    </div>
  );
}

// ---------- Perfil › Aparência (sem tela no Figma; o claro é a 29) ----------
const TEMAS: { tema: Tema; texto: string }[] = [
  { tema: 'escuro', texto: 'O padrão do Mapere, confortável à noite.' },
  { tema: 'claro', texto: 'O painel sobre o mapa fica claro, mais fácil de ler no sol.' },
  { tema: 'auto', texto: 'Segue o modo claro ou escuro do celular.' },
];

export function Aparencia() {
  const tema = useTema();
  return (
    <div className="tela">
      <main className="tela-corpo perfil-sub">
        <Topo titulo="Aparência" />
        <div className="opcoes" role="radiogroup" aria-label="Aparência">
          {TEMAS.map((t) => {
            const marcada = tema === t.tema;
            return (
              <label key={t.tema} className={`cartao opcao-cartao${marcada ? ' opcao-cartao--marcada' : ''}`}>
                <input type="radio" name="tema" className="sr" checked={marcada} onChange={() => mudarTema(t.tema)} />
                <span className="opcao-cartao-texto">
                  <span className="t-destaque">{NOME_TEMA[t.tema]}</span>
                  <span className="t-apoio c-secundario">{t.texto}</span>
                </span>
                <Opcao marcada={marcada} />
              </label>
            );
          })}
        </div>
        <p className="t-apoio c-secundario">A escolha fica só neste aparelho.</p>
      </main>
    </div>
  );
}
