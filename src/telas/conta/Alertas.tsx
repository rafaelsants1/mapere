// Tela 08 · Alertas: as mudanças de status dos favoritos com sino, em Hoje, Ontem e dias anteriores.
// Ao abrir, os não lidos são marcados como lidos no banco, mas continuam em destaque nesta visita.
import { useEffect, useState } from 'react';
import { Link, useLocation } from 'wouter';
import { Heart } from 'lucide-react';
import { Botao, CirculoStatus } from '../../ui/controles';
import { NavegacaoInferior } from '../../ui/estrutura';
import { useSessao } from '../../dados/contextoSessao';
import { useAlertas, useMarcarLidos, type Alerta } from '../../dados/alertas';
import { STATUS, confirmacoesTexto, horaCurta, tempoRelativo } from '../../lib/status';
import { MOTIVOS } from '../../lib/motivos';
import { SemConta } from './Favoritos';
import './conta.css';

const DIA_MS = 24 * 60 * 60 * 1000;
const dataLonga = new Intl.DateTimeFormat('pt-BR', { weekday: 'long', day: 'numeric', month: 'long' });

function inicioDoDia(t: number) {
  const d = new Date(t);
  d.setHours(0, 0, 0, 0);
  return d.getTime();
}

function grupoDe(iso: string, hoje: number): string {
  const dia = inicioDoDia(Date.parse(iso));
  if (dia === hoje) return 'Hoje';
  if (dia === hoje - DIA_MS) return 'Ontem';
  return dataLonga.format(new Date(dia));
}

// "Confirmado agora por 3 pessoas." · "Não iniciou a recarga · 2 confirmações." · "Antes: Livre."
function linhaAlerta(a: Alerta, deHoje: boolean): string {
  if (a.confirmacoes == null) {
    return a.statusAnterior ? `Antes estava ${STATUS[a.statusAnterior].nome.toLowerCase()}.` : 'Antes estava sem informação.';
  }
  if (a.motivo) return `${MOTIVOS[a.motivo].nome} · ${confirmacoesTexto(a.confirmacoes)}.`;
  const pessoas = a.confirmacoes === 1 ? '1 pessoa' : `${a.confirmacoes} pessoas`;
  return deHoje && a.ultimaEm ? `Confirmado ${tempoRelativo(a.ultimaEm)} por ${pessoas}.` : `Confirmado por ${pessoas}.`;
}

export function Alertas() {
  const [, navegar] = useLocation();
  const { usuarioId } = useSessao();
  const alertas = useAlertas(usuarioId);
  const { mutate: marcarLidos } = useMarcarLidos(usuarioId);
  // Hora em que a tela abriu: o que foi lido a partir daqui ainda aparece como novo.
  const [aberta] = useState(() => Date.now());

  const temNaoLido = Boolean(alertas.data?.some((a) => !a.lidoEm));
  useEffect(() => {
    if (temNaoLido) marcarLidos();
  }, [temNaoLido, marcarLidos]);

  const lista = alertas.data ?? [];
  const hoje = inicioDoDia(aberta);
  const grupos: { titulo: string; itens: Alerta[] }[] = [];
  for (const a of lista) {
    const titulo = grupoDe(a.criadoEm, hoje);
    const ultimo = grupos.at(-1);
    if (ultimo?.titulo === titulo) ultimo.itens.push(a);
    else grupos.push({ titulo, itens: [a] });
  }

  let conteudo;
  if (!usuarioId) {
    conteudo = <SemConta aba="alertas" texto="Entre para receber um aviso quando um posto favorito mudar de status." />;
  } else if (alertas.isPending) {
    conteudo = <div className="conta-carregando" aria-busy="true" />;
  } else if (alertas.isError && lista.length === 0) {
    conteudo = (
      <div className="conta-vazio">
        <p className="t-corpo">Não deu para carregar os alertas. Confira a internet e tente de novo.</p>
        <Botao onClick={() => alertas.refetch()}>Tentar de novo</Botao>
      </div>
    );
  } else if (lista.length === 0) {
    conteudo = (
      <div className="conta-vazio">
        <Heart size={24} aria-hidden="true" className="c-brasa" />
        <p className="t-corpo">Nenhum alerta ainda. Favorite um posto e ligue o sino para saber quando o status mudar.</p>
        <Botao onClick={() => navegar('/favoritos')}>Ver favoritos</Botao>
      </div>
    );
  } else {
    conteudo = grupos.map((g) => (
      <section key={g.titulo} className="alertas-grupo" aria-label={g.titulo}>
        <h2 className="t-rotulo c-secundario">{g.titulo}</h2>
        <ul className="alertas">
          {g.itens.map((a) => {
            const novo = !a.lidoEm || Date.parse(a.lidoEm) >= aberta - 5000;
            const deHoje = g.titulo === 'Hoje';
            return (
              <li key={a.id}>
                <Link href={`/posto/${a.postoId}`} className={`cartao alerta${novo ? ' alerta--novo' : ''}`}>
                  <CirculoStatus status={a.statusNovo} tamanho={40} />
                  <span className="alerta-texto">
                    <span className="t-corpo-forte">
                      {a.postoNome} {STATUS[a.statusNovo].frase}
                    </span>
                    <span className="t-apoio c-secundario">{linhaAlerta(a, deHoje)}</span>
                  </span>
                  <span className={`alerta-hora numero ${novo ? 't-corpo-forte c-brasa' : 't-apoio c-secundario'}`}>
                    {deHoje ? tempoRelativo(a.criadoEm) : horaCurta(a.criadoEm)}
                  </span>
                  {novo && <span className="sr">, novo</span>}
                </Link>
              </li>
            );
          })}
        </ul>
      </section>
    ));
  }

  return (
    <div className="tela tela--com-nav">
      <main className="tela-corpo conta-lista">
        <header className="bloco-titulo">
          <h1 className="t-titulo">Alertas</h1>
          <p className="t-corpo c-secundario">Avisamos quando o status de um favorito muda.</p>
        </header>
        {conteudo}
      </main>
      <NavegacaoInferior ativa="alertas" />
    </div>
  );
}
