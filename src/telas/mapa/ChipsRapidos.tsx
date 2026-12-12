// Filtros rápidos do topo do mapa (01) e da busca (15). Gravam direto nos filtros guardados.
import { useLocation } from 'wouter';
import { Zap } from 'lucide-react';
import { ChipFiltro } from '../../ui/controles';
import { formatarKw, ordenarPlugues, rotuloPlugue } from '../../lib/plugues';
import type { TipoPlugue } from '../../lib/tipos';
import type { Filtros } from '../../dados/postos';

export function ChipsRapidos({
  filtros,
  aoMudar,
  doCarro,
  kwDoCarro,
  temConta,
  fundo,
  cargaRapida = true,
}: {
  filtros: Filtros;
  aoMudar: (f: Filtros) => void;
  doCarro: TipoPlugue[] | null;
  kwDoCarro: number | null;
  temConta: boolean;
  fundo: 'claro' | 'escuro';
  cargaRapida?: boolean;
}) {
  const [, navegar] = useLocation();
  const rotuloCarro = doCarro
    ? `${rotuloPlugue[ordenarPlugues(doCarro)[0]]}${kwDoCarro ? ` · até ${formatarKw(kwDoCarro)}` : ''}`
    : null;
  return (
    <div className="chips-rapidos" role="group" aria-label="Filtros rápidos">
      {rotuloCarro && (
        <ChipFiltro
          fundo={fundo}
          ativo={filtros.plugues === null}
          icone={fundo === 'claro' ? Zap : undefined}
          semIcone
          aria-label={`Só conectores do seu carro: ${rotuloCarro}`}
          onClick={() => aoMudar({ ...filtros, plugues: filtros.plugues === null ? [] : null })}
        >
          <span className="numero">{rotuloCarro}</span>
        </ChipFiltro>
      )}
      {!rotuloCarro && temConta && (
        <ChipFiltro fundo={fundo} semIcone ativo={false} onClick={() => navegar('/veiculo?depois=/')}>
          Informar meu carro
        </ChipFiltro>
      )}
      {cargaRapida && (
        <ChipFiltro
          fundo={fundo}
          semIcone
          ativo={filtros.cargaRapida}
          onClick={() => aoMudar({ ...filtros, cargaRapida: !filtros.cargaRapida })}
        >
          Carga rápida
        </ChipFiltro>
      )}
      <ChipFiltro fundo={fundo} semIcone ativo={filtros.soLivres} onClick={() => aoMudar({ ...filtros, soLivres: !filtros.soLivres })}>
        Só livres
      </ChipFiltro>
      <ChipFiltro
        fundo={fundo}
        semIcone
        ativo={filtros.ultimaHora}
        onClick={() => aoMudar({ ...filtros, ultimaHora: !filtros.ultimaHora })}
      >
        Última hora
      </ChipFiltro>
    </div>
  );
}
