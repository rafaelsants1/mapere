// Telas 34 (Carregando) e 11 (Boas-vindas).
import type { ReactNode } from 'react';
import { useLocation } from 'wouter';
import { Bell, Plug, Users } from 'lucide-react';
import { BotaoLink } from '../../ui/controles';
import { Logotipo, Ondulado } from '../../ui/estrutura';
import { marcarExplorando } from '../../dados/contextoSessao';

// 34 · Carregando: logotipo, barra de 140 × 4 e a frase. A barra enche sozinha (34B é o fim dela).
export function Carregando({ texto = 'Carregando os postos perto de você…' }: { texto?: string }) {
  return (
    <main className="carregando" aria-busy="true">
      <Logotipo />
      <span className="carregando-barra" aria-hidden="true">
        <span />
      </span>
      <p className="t-apoio c-secundario" role="status">
        {texto}
      </p>
    </main>
  );
}

function Beneficio({ icone, titulo, children }: { icone: ReactNode; titulo: string; children: ReactNode }) {
  return (
    <li className="beneficio">
      <span className="beneficio-icone">{icone}</span>
      <span className="beneficio-texto">
        <strong className="t-corpo-forte">{titulo}</strong>
        <span className="t-corpo c-secundario">{children}</span>
      </span>
    </li>
  );
}

// 11 · Boas-vindas
export function BoasVindas() {
  const [, navegar] = useLocation();
  return (
    <div className="tela tela--acesso">
      <main className="tela-corpo boas-vindas">
        <header className="boas-vindas-topo">
          <Logotipo />
          <Ondulado cor="var(--c-brasa)" altura={12} periodo={21.6} />
        </header>
        <h1 className="t-titulo">Saiba se o posto está livre antes de sair.</h1>
        <p className="t-corpo c-secundario">
          Status em tempo real confirmado por motoristas, filtro automático para o seu carro e zero surpresas na rota.
        </p>
        <ul className="beneficios">
          <Beneficio icone={<Users size={24} aria-hidden="true" />} titulo="Status ao vivo da comunidade">
            Veja há quantos minutos o carregador foi confirmado.
          </Beneficio>
          <Beneficio icone={<Plug size={24} aria-hidden="true" />} titulo="Compatível com seu veículo">
            Mostra apenas plugues e potência certos para você.
          </Beneficio>
          <Beneficio icone={<Bell size={24} aria-hidden="true" />} titulo="Alertas de mudança">
            Receba aviso se um posto favoritado ficar livre ou com defeito.
          </Beneficio>
        </ul>
      </main>
      <footer className="rodape-fixo">
        <BotaoLink href="/criar-conta" className="botao--52">
          Criar conta e configurar carro
        </BotaoLink>
        <BotaoLink href="/entrar" tipo="superficie" className="botao--52">
          Já tenho conta · Entrar
        </BotaoLink>
        <button
          type="button"
          className="link-texto link-explorar t-apoio c-secundario"
          onClick={() => {
            marcarExplorando();
            navegar('/');
          }}
        >
          Explorar mapa sem cadastro
        </button>
      </footer>
    </div>
  );
}
