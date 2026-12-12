// Tela 23 · Sobre o Mapere, e as páginas que ela abre: termos, política de privacidade e licenças.
// Termos e política são resumos do que o app faz hoje, marcados como versão de demonstração:
// o texto jurídico completo sai com o lançamento.
import { Link } from 'wouter';
import { Flag, Info, Shield, Users } from 'lucide-react';
import { ChipStatus } from '../../ui/controles';
import { Logotipo, Ondulado, Topo } from '../../ui/estrutura';
import type { Status } from '../../lib/status';
import { LinhaMenu } from './Perfil';
import './perfil.css';

const VERSAO = '1.0';
const STATUS_LEGENDA: Status[] = ['livre', 'ocupado', 'defeito', 'seminfo'];

export function Sobre() {
  return (
    <div className="tela">
      <main className="tela-corpo perfil-sub">
        <Topo titulo="Sobre" />
        <div className="sobre-marca">
          <Logotipo />
          <Ondulado cor="var(--c-brasa)" />
        </div>
        <p className="t-rotulo c-secundario">Versão {VERSAO} · Aracaju</p>
        <p className="sobre-descricao">
          Mostra se o posto de recarga está livre e funcionando agora, com a confirmação de quem está lá.
        </p>

        <section className="cartao perfil-cartao" aria-labelledby="sobre-status">
          <h2 id="sobre-status" className="t-rotulo c-secundario">
            Como ler o status
          </h2>
          <div className="sobre-chips">
            {STATUS_LEGENDA.map((s) => (
              <ChipStatus key={s} status={s} />
            ))}
          </div>
          <p className="t-apoio c-secundario">
            Ao lado do status vêm a idade (“há 4 min”) e quantas pessoas confirmaram. Quanto mais recente e mais confirmado, mais
            dá para confiar.
          </p>
        </section>

        <nav className="cartao menu" aria-label="Sobre o Mapere">
          <LinhaMenu href="/perfil/sobre/termos" icone={Info} nome="Termos de uso" />
          <LinhaMenu href="/perfil/sobre/privacidade" icone={Shield} nome="Política de privacidade" />
          <LinhaMenu
            href="https://www.instagram.com/mapere.app/"
            icone={Users}
            nome="Fale com a gente"
            apoio="@mapere.app no Instagram"
          />
          <LinhaMenu href="/perfil/sobre/licencas" icone={Flag} nome="Licenças de código aberto" />
        </nav>

        <p className="t-apoio c-secundario">Map + ampere. Feito em Aracaju.</p>
        <Link href="/banco" className="link-texto t-apoio c-secundario sobre-banco">
          Painel técnico da demonstração
        </Link>
      </main>
    </div>
  );
}

// ---------- Páginas de texto ----------
type Bloco = { titulo: string; texto: string };

const AVISO_DEMO = 'Versão de demonstração. O texto completo sai junto com o lançamento do app.';

const DOCUMENTOS: Record<'termos' | 'privacidade', { titulo: string; blocos: Bloco[] }> = {
  termos: {
    titulo: 'Termos de uso',
    blocos: [
      {
        titulo: 'O que o Mapere é',
        texto:
          'Um mapa colaborativo: o status de cada posto vem de quem passou por lá. Ele pode estar desatualizado, por isso cada status mostra há quanto tempo e quantas pessoas confirmaram.',
      },
      {
        titulo: 'O que você confirma',
        texto:
          'Confirme só o que viu no posto. Fotos de relatos ficam visíveis para todos: mostre o carregador, não pessoas nem placas.',
      },
    ],
  },
  privacidade: {
    titulo: 'Política de privacidade',
    blocos: [
      {
        titulo: 'Na sua conta',
        texto: 'Nome, e-mail, o modelo e os conectores do seu carro, seus favoritos e os alertas que você ligou.',
      },
      {
        titulo: 'No que você confirma',
        texto:
          'O status, a hora e o motivo de cada check-in, e os relatos com descrição e foto. Os outros veem isso sem a sua localização. O seu nome aparece junto, a não ser que você desligue essa opção em Privacidade.',
      },
      {
        titulo: 'Só neste aparelho',
        texto:
          'A sua posição, os filtros, a aparência e os relatos que ainda não foram enviados. Nada disso vai para o servidor.',
      },
      {
        titulo: 'Notificações',
        texto: 'Com elas ligadas, o navegador dá um endereço de entrega dos avisos. Ele é apagado quando você desliga.',
      },
      {
        titulo: 'Seus dados, suas escolhas',
        texto: 'Em Perfil › Privacidade você baixa tudo o que está na sua conta e pode excluí-la a qualquer momento.',
      },
    ],
  },
};

export function Documento({ doc }: { doc: 'termos' | 'privacidade' }) {
  const d = DOCUMENTOS[doc];
  return (
    <div className="tela">
      <main className="tela-corpo perfil-sub documento">
        <Topo titulo={d.titulo} />
        <p className="t-apoio c-secundario">{AVISO_DEMO}</p>
        {d.blocos.map((b) => (
          <section key={b.titulo} className="documento-bloco">
            <h2 className="t-corpo-forte">{b.titulo}</h2>
            <p className="t-corpo c-secundario">{b.texto}</p>
          </section>
        ))}
      </main>
    </div>
  );
}

const CREDITOS: { grupo: string; itens: { nome: string; detalhe: string }[] }[] = [
  {
    grupo: 'Dados e mapa',
    itens: [
      { nome: 'Open Charge Map', detalhe: 'Cadastro dos postos de recarga' },
      { nome: 'OpenStreetMap', detalhe: '© colaboradores do OpenStreetMap, licença ODbL' },
      { nome: 'OpenFreeMap', detalhe: 'Tiles do mapa, no esquema OpenMapTiles' },
      { nome: 'OSRM', detalhe: 'Rotas até o posto (servidor público de demonstração)' },
    ],
  },
  {
    grupo: 'Código e fonte',
    itens: [
      { nome: 'React', detalhe: 'MIT' },
      { nome: 'MapLibre GL JS', detalhe: 'BSD-3-Clause' },
      { nome: 'Supabase JS', detalhe: 'MIT' },
      { nome: 'TanStack Query', detalhe: 'MIT' },
      { nome: 'Lucide', detalhe: 'Ícones, ISC' },
      { nome: 'Motion', detalhe: 'MIT' },
      { nome: 'wouter', detalhe: 'Unlicense' },
      { nome: 'Bricolage Grotesque', detalhe: 'Fonte, SIL Open Font License 1.1' },
    ],
  },
];

export function Licencas() {
  return (
    <div className="tela">
      <main className="tela-corpo perfil-sub">
        <Topo titulo="Licenças" />
        {CREDITOS.map((g) => (
          <section key={g.grupo} className="notificacoes-bloco" aria-label={g.grupo}>
            <h2 className="t-rotulo c-secundario">{g.grupo}</h2>
            <ul className="cartao notificacoes-lista">
              {g.itens.map((i) => (
                <li key={i.nome} className="notificacoes-linha">
                  <span className="notificacoes-linha-texto">
                    <span className="t-corpo-forte">{i.nome}</span>
                    <span className="t-apoio c-secundario">{i.detalhe}</span>
                  </span>
                </li>
              ))}
            </ul>
          </section>
        ))}
      </main>
    </div>
  );
}
