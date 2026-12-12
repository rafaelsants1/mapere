// Artigo antes do nome do posto, como no Figma: "que o Posto Via Expressa está livre",
// "o que você viu no Posto Via Expressa". Os nomes vêm do Open Charge Map e variam: quando a
// primeira palavra não diz o gênero, a frase sai sem artigo ("em Tesla Destination").

const MASCULINO =
  /^(posto|eletroposto|shopping|supermercado|hipermercado|carregador|ponto|hotel|estacionamento|centro|park|parque|condom[ií]nio|restaurante|atacad[aã]o)\b/i;
const FEMININO =
  /^(esta[cç][aã]o|loja|concession[aá]ria|rede|farm[aá]cia|pra[cç]a|garagem|universidade|faculdade|prefeitura|padaria|eletrovia)\b/i;

function genero(nome: string): 'o' | 'a' | null {
  if (MASCULINO.test(nome)) return 'o';
  if (FEMININO.test(nome)) return 'a';
  return null;
}

/** "o Posto Via Expressa", "a Estação Centro" ou só o nome. */
export function comArtigo(nome: string): string {
  const g = genero(nome);
  return g ? `${g} ${nome}` : nome;
}

/** "no Posto Via Expressa", "na Estação Centro" ou "em Tesla Destination". */
export function emNome(nome: string): string {
  const g = genero(nome);
  return g ? `n${g} ${nome}` : `em ${nome}`;
}
