// Tela 30 · Suas contribuições: check-ins do mês por status, relatos do mês e os 4 check-ins mais recentes.
import { Link } from 'wouter';
import { Botao, ChipStatus } from '../../ui/controles';
import { Ondulado, Topo } from '../../ui/estrutura';
import { useContribuicoes } from '../../dados/perfil';
import type { StatusBanco } from '../../lib/status';
import '../conta/conta.css';
import './perfil.css';

const nomeMes = new Intl.DateTimeFormat('pt-BR', { month: 'long' });
const diaSemana = new Intl.DateTimeFormat('pt-BR', { weekday: 'short' });
const diaMes = new Intl.DateTimeFormat('pt-BR', { day: '2-digit', month: '2-digit' });
const hora = new Intl.DateTimeFormat('pt-BR', { hour: '2-digit', minute: '2-digit' });
const ORDEM: StatusBanco[] = ['livre', 'ocupado', 'defeito'];

function inicioDoDia(d: Date) {
  const c = new Date(d);
  c.setHours(0, 0, 0, 0);
  return c.getTime();
}

// "Hoje, 16:52" · "Ontem, 08:10" · "Seg, 23/11 · 18:35"
function quando(iso: string): string {
  const d = new Date(iso);
  const dias = Math.round((inicioDoDia(new Date()) - inicioDoDia(d)) / 86_400_000);
  if (dias === 0) return `Hoje, ${hora.format(d)}`;
  if (dias === 1) return `Ontem, ${hora.format(d)}`;
  const semana = diaSemana.format(d).replace('.', '');
  return `${semana[0].toLocaleUpperCase('pt-BR')}${semana.slice(1)}, ${diaMes.format(d)} · ${hora.format(d)}`;
}

function frasesRelatos(n: number) {
  if (n === 0) return 'Nenhum relato de problema neste mês.';
  return n === 1 ? 'E 1 relato de problema enviado.' : `E ${n} relatos de problema enviados.`;
}

export function Contribuicoes({ usuarioId }: { usuarioId: string }) {
  const contribuicoes = useContribuicoes(usuarioId);
  const c = contribuicoes.data;

  return (
    <div className="tela">
      <main className="tela-corpo perfil-sub">
        <Topo titulo="Suas contribuições" />
        {!c ? (
          contribuicoes.isError ? (
            <div className="conta-vazio">
              <p className="t-corpo">Não deu para carregar. Confira a internet e tente de novo.</p>
              <Botao onClick={() => contribuicoes.refetch()}>Tentar de novo</Botao>
            </div>
          ) : (
            <div className="conta-carregando" aria-busy="true" />
          )
        ) : (
          <>
            <section className="cartao perfil-cartao contrib-mes" aria-labelledby="contrib-mes">
              <h2 id="contrib-mes" className="t-rotulo c-secundario">
                {nomeMes.format(new Date(c.mes))}
              </h2>
              <p className="perfil-numero">
                <span className="t-numero numero">{c.total}</span>
                <span className="perfil-numero-texto c-secundario">
                  {c.total === 1 ? 'check-in neste mês' : 'check-ins neste mês'}
                </span>
              </p>
              <Ondulado cor="var(--c-tinta-suave)" />
              <ul className="contrib-status">
                {ORDEM.map((s) => (
                  <li key={s}>
                    <ChipStatus status={s} />
                    <span className="t-destaque numero">{c.porStatus[s]}</span>
                  </li>
                ))}
              </ul>
              <p className="t-apoio c-secundario">{frasesRelatos(c.relatos)}</p>
            </section>

            <section className="notificacoes-bloco" aria-labelledby="contrib-recentes">
              <h2 id="contrib-recentes" className="t-rotulo c-secundario">
                Mais recentes
              </h2>
              {c.recentes.length === 0 ? (
                <p className="conta-vazio t-corpo">Nenhum check-in ainda. Quando passar por um posto, conte como ele está.</p>
              ) : (
                <ul className="cartao notificacoes-lista">
                  {c.recentes.map((r) => (
                    <li key={r.id}>
                      <Link href={`/posto/${r.postoId}`} className="notificacoes-linha contrib-linha">
                        <span className="notificacoes-linha-texto">
                          <span className="t-corpo-forte">{r.postoNome}</span>
                          <span className="t-apoio c-secundario numero">
                            {quando(r.criadoEm)}
                            {r.comRelato ? ' · com relato' : ''}
                          </span>
                        </span>
                        <ChipStatus status={r.status} />
                      </Link>
                    </li>
                  ))}
                </ul>
              )}
            </section>
          </>
        )}
        <p className="t-apoio c-secundario">
          Sem pontos nem prêmios: cada check-in deixa o mapa mais confiável para quem vem depois.
        </p>
      </main>
    </div>
  );
}
