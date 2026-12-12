// Tela 06 · Filtros. Edita uma cópia; "Mostrar postos" grava e volta para o mapa, o X descarta.
import { useState } from 'react';
import { useLocation } from 'wouter';
import { Map as IconeMapa } from 'lucide-react';
import { Botao, ChipFiltro, Interruptor } from '../../ui/controles';
import { Topo } from '../../ui/estrutura';
import { useSessao } from '../../dados/contextoSessao';
import { FAIXAS, PLUGUES_DO_SELETOR, useVeiculo } from '../../dados/veiculo';
import { FILTROS_PADRAO, pluguesDoFiltro, useFiltros, type Filtros as TipoFiltros } from '../../dados/postos';
import { ordenarPlugues, rotuloPlugue } from '../../lib/plugues';
import type { TipoPlugue } from '../../lib/tipos';
import './mapa.css';

function LinhaInterruptor({
  titulo,
  texto,
  ligado,
  aoMudar,
}: {
  titulo: string;
  texto: string;
  ligado: boolean;
  aoMudar: (v: boolean) => void;
}) {
  return (
    <div className="filtro-linha">
      <div className="filtro-linha-texto">
        <p className="t-corpo-forte">{titulo}</p>
        <p className="t-apoio c-secundario">{texto}</p>
      </div>
      <Interruptor ligado={ligado} aoMudar={aoMudar} rotulo={titulo} />
    </div>
  );
}

export function Filtros() {
  const [, navegar] = useLocation();
  const { usuarioId } = useSessao();
  const veiculo = useVeiculo(usuarioId);
  const doCarro = veiculo.data?.plugues.length ? veiculo.data.plugues : null;
  const [salvos, guardar] = useFiltros();
  const [f, setF] = useState<TipoFiltros>(salvos);

  // Os conectores marcados agora (null do filtro = os do carro).
  const marcados = pluguesDoFiltro(f, doCarro) ?? [];
  const opcoes = [...new Set([...PLUGUES_DO_SELETOR, ...ordenarPlugues(doCarro ?? [])])];

  function alternarPlugue(t: TipoPlugue) {
    const novos = marcados.includes(t) ? marcados.filter((x) => x !== t) : [...marcados, t];
    // Voltou a ser exatamente o carro: guarda como "do carro", e acompanha uma troca de veículo.
    const igualAoCarro = doCarro && novos.length === doCarro.length && novos.every((x) => doCarro.includes(x));
    setF({ ...f, plugues: igualAoCarro ? null : novos });
  }

  function mostrar() {
    guardar(f);
    navegar('/');
  }

  return (
    <div className="tela">
      <main className="tela-corpo filtros">
        <Topo
          fechar
          titulo="Filtros"
          voltarPara="/"
          direita={
            <button type="button" className="link-brasa t-corpo-forte" onClick={() => setF(FILTROS_PADRAO)}>
              Limpar
            </button>
          }
        />

        <section className="filtro-secao" aria-labelledby="f-status">
          <h2 id="f-status" className="t-subtitulo">
            Status
          </h2>
          <LinhaInterruptor
            titulo="Só postos livres"
            texto="Esconde ocupados, com defeito e sem informação."
            ligado={f.soLivres}
            aoMudar={(v) => setF({ ...f, soLivres: v })}
          />
        </section>

        <section className="filtro-secao" aria-labelledby="f-conector">
          <h2 id="f-conector" className="t-subtitulo">
            {doCarro ? 'Conector do seu carro' : 'Conector'}
          </h2>
          <div className="filtro-chips" role="group" aria-labelledby="f-conector">
            {opcoes.map((t) => (
              <ChipFiltro key={t} ativo={marcados.includes(t)} onClick={() => alternarPlugue(t)}>
                {rotuloPlugue[t]}
              </ChipFiltro>
            ))}
          </div>
          {marcados.length === 0 && <p className="t-apoio c-secundario">Sem conector marcado, o mapa mostra todos.</p>}
        </section>

        <section className="filtro-secao" aria-labelledby="f-potencia">
          <h2 id="f-potencia" className="t-subtitulo">
            Potência
          </h2>
          <div className="filtro-chips" role="group" aria-labelledby="f-potencia">
            <ChipFiltro ativo={f.potencia === 'qualquer'} onClick={() => setF({ ...f, potencia: 'qualquer' })}>
              Qualquer
            </ChipFiltro>
            {FAIXAS.map(({ id, rotulo }) => (
              <ChipFiltro key={id} ativo={f.potencia === id} onClick={() => setF({ ...f, potencia: id })}>
                <span className="numero">{rotulo}</span>
              </ChipFiltro>
            ))}
          </div>
        </section>

        <section className="filtro-secao" aria-labelledby="f-recente">
          <h2 id="f-recente" className="t-subtitulo">
            Informação recente
          </h2>
          <LinhaInterruptor
            titulo="Confirmado na última hora"
            texto="Mostra só postos com check-in recente."
            ligado={f.ultimaHora}
            aoMudar={(v) => setF({ ...f, ultimaHora: v })}
          />
        </section>
      </main>
      <footer className="rodape-fixo">
        <Botao icone={IconeMapa} onClick={mostrar}>
          Mostrar postos
        </Botao>
      </footer>
    </div>
  );
}
