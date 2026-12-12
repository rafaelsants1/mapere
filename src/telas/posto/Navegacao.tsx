// Navegação curva a curva na tela de rota (Rota.tsx): a faixa com a próxima manobra em cima, o
// "Recentralizar" e o cartão com tempo, distância e chegada embaixo (a lógica fica em guiaNavegacao.ts).
import { useEffect, useState } from 'react';
import { CheckCircle2, MapPin, Navigation, X } from 'lucide-react';
import { Botao } from '../../ui/controles';
import { formatarDistancia, formatarEta } from '../../lib/geo';
import { distanciaNav } from '../../lib/navegacao';
import type { Guia, ModoNavegacao } from './guiaNavegacao';

const hora = new Intl.DateTimeFormat('pt-BR', { hour: '2-digit', minute: '2-digit' });

export function PainelNavegacao({
  guia,
  modo,
  nomePosto,
  soltou,
  recalculando,
  aoRecentrar,
  aoEncerrar,
  aoFazerCheckin,
}: {
  guia: Guia;
  modo: ModoNavegacao;
  nomePosto: string;
  soltou: boolean;
  recalculando: boolean;
  aoRecentrar: () => void;
  aoEncerrar: () => void;
  aoFazerCheckin: () => void;
}) {
  const I = guia.icone;
  const minutos = Math.max(1, Math.round(guia.restanteS / 60));
  // A hora de chegada parte de quando a navegação abriu e anda a cada 15 s.
  const [agora, setAgora] = useState(() => Date.now());
  useEffect(() => {
    const t = window.setInterval(() => setAgora(Date.now()), 15_000);
    return () => window.clearInterval(t);
  }, []);
  return (
    <div className="nav-camada">
      <div className="nav-topo">
        <section className={`nav-faixa${guia.chegou ? ' nav-faixa--fim' : ''}`} role="status" aria-live="polite">
          <span className="nav-faixa-icone" aria-hidden="true">
            {guia.chegou ? <MapPin size={30} strokeWidth={2.4} /> : <I size={30} strokeWidth={2.4} />}
          </span>
          <div className="nav-faixa-texto">
            {guia.chegou ? (
              <>
                <p className="nav-faixa-dist">Você chegou</p>
                <p className="t-corpo-forte">{nomePosto}</p>
              </>
            ) : (
              <>
                <p className="nav-faixa-dist numero">{distanciaNav(guia.ateManobraM)}</p>
                <p className="t-corpo-forte nav-faixa-instrucao">{recalculando ? 'Recalculando a rota…' : guia.instrucao}</p>
              </>
            )}
          </div>
        </section>
        {guia.depois && !guia.chegou && !recalculando && <p className="nav-depois t-apoio">Depois: {guia.depois}</p>}
      </div>

      {soltou && !guia.chegou && (
        <button type="button" className="nav-recentrar t-corpo-forte" onClick={aoRecentrar}>
          <Navigation size={18} aria-hidden="true" />
          Recentralizar
        </button>
      )}

      <section className="nav-base" aria-label="Resumo da viagem">
        {guia.chegou ? (
          <div className="nav-base-chegou">
            <Botao icone={CheckCircle2} onClick={aoFazerCheckin}>
              Fazer check-in
            </Botao>
            <Botao tipo="secundario" className="botao--contorno-forte" onClick={aoEncerrar}>
              Encerrar
            </Botao>
          </div>
        ) : (
          <>
            <div className="nav-base-resumo">
              <p className="numero">
                <span className="t-titulo">{formatarEta(minutos)}</span>
              </p>
              <p className="t-corpo c-secundario numero">
                {formatarDistancia(guia.restanteM)} · chegada às {hora.format(agora + guia.restanteS * 1000)}
              </p>
              {modo === 'previa' && <p className="t-rotulo nav-previa">Prévia do trajeto</p>}
            </div>
            <button type="button" className="nav-encerrar" onClick={aoEncerrar} aria-label="Encerrar a navegação">
              <X size={24} strokeWidth={2.4} aria-hidden="true" />
            </button>
          </>
        )}
      </section>
    </div>
  );
}
