# Mapere · demo

Demonstração do Mapere com três telas: **Criar conta**, **Escolha o modelo** e **Perfil**. O Perfil tem o painel "Direto do banco", que mostra o que ficou gravado no Supabase. Mapa, check-in e o restante do app ficam para depois.

Vite + React + TypeScript, com `@supabase/supabase-js` e a chave publishable. O banco já existe e a demo não altera o schema. A única mudança feita para ela, com aprovação, foi a coluna `modelo_veiculo.categoria` (migração `05_categoria_veiculo`), que separa carro de duas rodas.

## Como rodar

```bash
npm install
cp .env.example .env   # preencha VITE_SUPABASE_URL e VITE_SUPABASE_PUBLISHABLE_KEY
npm run dev
```

Abra o endereço que o Vite mostrar (normalmente http://localhost:5173).

## Em produção

A demo está no ar em **https://mapere-demo.vercel.app**, no projeto `mapere-demo` da Vercel. As duas variáveis do `.env.example` estão cadastradas lá, no ambiente Production, e o build roda na própria Vercel.

Para publicar uma versão nova, rode na pasta do projeto:

```bash
vercel deploy --prod
```

Para apresentar sem criar conta ao vivo, use a conta fixa `demo@mapere.dev`. A senha não fica no repositório: peça a quem cuida da demo.

## Pré-requisito: "Confirm email" desligado

No painel do Supabase, abra **Authentication > Sign In / Providers > Email** e desligue **Confirm email**.

Se ele estiver ligado, o `signUp` não devolve sessão, a pessoa não fica logada e o RLS barra a gravação do veículo. O app avisa na Tela A: "A confirmação de e-mail está ligada no Supabase."

Para conferir sem abrir o painel, rode o comando abaixo. A resposta precisa trazer `"mailer_autoconfirm":true`.

```bash
curl -s "$VITE_SUPABASE_URL/auth/v1/settings" -H "apikey: $VITE_SUPABASE_PUBLISHABLE_KEY"
```

## Roteiro de apresentação

1. Abra o app no navegador. Em outra aba, abra o Table Editor do Supabase na tabela `usuario`, ainda sem a pessoa nova.
2. Crie a conta ao vivo com o nome de alguém da plateia.
3. Escolha um carro (a busca aceita marca ou modelo) e mostre a frase "Os conectores do carro são preenchidos sozinhos.": os plugues do modelo acendem no painel "Seu veículo", preso embaixo da tela.
4. Na tela Perfil, mostre o painel "Direto do banco": o JSON de `usuario`, `veiculo` e `veiculo_plugue`, com o horário de cada leitura.
5. Atualize o Table Editor. A linha nova aparece em `usuario`, criada pelo trigger, e em `veiculo`.
6. Toque em **Trocar veículo** e escolha o **JAC E-JS1**. Ele é o único do catálogo com tomada GB/T, então `veiculo_plugue` passa de CCS2 e Tipo 2 para GB/T e a potência cai para 20 kW.

Para repetir com outra pessoa, toque em **Sair**.

## Catálogo

São 33 carros elétricos vendidos no Brasil, separados por marca. Fontes, critérios e dados ainda a confirmar estão em [CATALOGO.md](CATALOGO.md).

A aba **Duas rodas** está vazia de propósito. Só entram ali motos e scooters que recarregam em posto (Tipo 2 ou CCS2), e as motos da lista pesquisada recarregam todas na tomada.

## Depois da apresentação

Apague as contas de teste (`teste+1` a `teste+4@mapere.dev`) em **Authentication > Users**. A exclusão vai em cascata para `usuario`, `veiculo` e `veiculo_plugue`. A conta `demo@mapere.dev` fica: ela é a conta fixa da demo.

## Estrutura

- `src/lib/supabase.ts`: cliente, com URL e chave lidas só do `.env`.
- `src/lib/tipos.ts`: tipos escritos à mão a partir das colunas do banco.
- `src/telas/`: `CriarConta` (Tela A), `EscolherModelo` (Tela B) e `Perfil` (Tela C).
- `src/styles/tokens.css` e `public/fonts/`: copiados da landing (`mapere-landing-page`).
