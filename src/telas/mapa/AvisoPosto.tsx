// Aviso de abertura (no lugar da antiga folha "Posto mais próximo"): o posto livre mais perto da pessoa, acima da
// navegação. Some sozinho; tocar mostra o posto no mapa. Sem posto livre confirmado, diz isso e sugere o mais perto.
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import { X } from 'lucide-react';
import { formatarDistancia, formatarEta, etaMin } from '../../lib/geo';
import { STATUS, tempoRelativo } from '../../lib/status';
import { CirculoStatus } from '../../ui/controles';
import type { Posto } from '../../dados/postos';

export const DURACAO_AVISO_MS = 8000;

export function AvisoPosto({
  posto,
  visivel,
  aoAbrir,
  aoFechar,
}: {
  posto: Posto | null;
  visivel: boolean;
  aoAbrir: (id: string) => void;
  aoFechar: () => void;
}) {
  const reduzir = useReducedMotion();
  const livre = posto?.status === 'livre';
  const titulo = livre ? 'Livre mais perto de você' : 'Nenhum posto livre confirmado por perto';
  let detalhe = '';
  if (posto) {
    const quando = livre && posto.confirmadoEm ? ` · confirmado ${tempoRelativo(posto.confirmadoEm)}` : '';
    const status = livre ? '' : ` · ${STATUS[posto.status].nome.toLowerCase()}`;
    detalhe = `${formatarDistancia(posto.distanciaM)} · ${formatarEta(etaMin(posto.distanciaM))}${livre ? quando : status}`;
  }

  return (
    <div className="aviso-posto-area" role="status" aria-live="polite">
      <AnimatePresence>
        {visivel && posto && (
          <motion.div
            key="aviso"
            className={`aviso-posto${livre ? ' aviso-posto--livre' : ''}`}
            style={{ '--duracao-aviso': `${DURACAO_AVISO_MS}ms` } as React.CSSProperties}
            initial={reduzir ? { opacity: 0 } : { opacity: 0, y: 28, scale: 0.94 }}
            animate={reduzir ? { opacity: 1 } : { opacity: 1, y: 0, scale: 1 }}
            exit={reduzir ? { opacity: 0 } : { opacity: 0, y: 18, scale: 0.97, transition: { duration: 0.22 } }}
            transition={{ type: 'spring', stiffness: 380, damping: 30 }}
          >
            <button
              type="button"
              className="aviso-posto-corpo"
              onClick={() => aoAbrir(posto.id)}
              aria-label={`${titulo}: ${posto.nome}, ${detalhe}. Ver no mapa`}
            >
              <CirculoStatus status={posto.status} tamanho={40} />
              <span className="aviso-posto-texto">
                <span className="aviso-posto-titulo t-rotulo">{titulo}</span>
                <span className="aviso-posto-nome t-corpo-forte">{posto.nome}</span>
                <span className="aviso-posto-detalhe t-apoio numero">{detalhe}</span>
              </span>
            </button>
            <button type="button" className="aviso-posto-fechar" onClick={aoFechar} aria-label="Fechar o aviso">
              <X size={18} strokeWidth={2.2} aria-hidden="true" />
            </button>
            <span className="aviso-posto-tempo" aria-hidden="true" />
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
