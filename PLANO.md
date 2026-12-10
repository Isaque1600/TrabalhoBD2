# Plano – Unidade II: CRUD com NoSQL (Sistema de Restaurante)

Enunciado: `MyThings/Projects/BD2/Projeto - Unidade II (BD II).md`
Base: projeto da Unidade I (`MyThings/Projects/BD2/Projeto BD2 - Sistema de Restaurante.md`), migrado para MongoDB.

## Decisões

| Tema | Decisão |
|---|---|
| Cenário | Sistema de restaurante da Unidade I |
| Banco | MongoDB 8: Docker no local, **Atlas M0** no deploy |
| Collections | `usuarios`, `produtos`, `insumos`, `vendas` (sem a movimentação de estoque) |
| Embutido | Perfil e categoria viram campos de texto; opções e ficha técnica são arrays dentro do produto; o estoque é um objeto embutido no insumo; itens e suas opções são arrays dentro da venda |
| Referências | `ObjectId`: `ficha_tecnica.insumo_id`, `itens.produto_id`, `atendente.usuario_id` (o atendente guarda também uma cópia do nome) |
| Dinheiro | No banco: `*_centavos` como inteiro. Na API: string `"22.00"` na entrada e na saída. `decimal.js` no back e no front. Campos de dinheiro: `preco`, `preco_adicional`, `custo_unitario`, `total` |
| Migrations | `migrate-mongo` com `001-criar-colecoes`: as 4 collections e índices únicos em `usuarios.email`, `produtos.nome` e `insumos.nome`. Sem `$jsonSchema`, para manter os documentos flexíveis. Se o migrate-mongo não rodar `.ts`, usar um runner próprio (~40 linhas) |
| Seed | Os dados da Unidade I (6 usuários, 11 produtos, 16 insumos, 10 vendas), com as referências ligadas pelo próprio script. Os preços dos itens vêm do produto e o total é calculado por `calcularTotalCentavos` (`services/vendas.service.ts`), conferido contra os totais do SQL. Campos que eram `NULL` no SQL (`mesa`, `forma_pagamento`, `observacao`) ficam ausentes do documento. Datas no horário de Brasília (-03:00) |
| Usuários | Sem `senha_hash`: o projeto não tem login, então o campo foi removido para não expor nada sensível nos GETs |
| Backend | Express 5, TypeScript e o driver oficial `mongodb`. `tsx` no desenvolvimento, `tsc` → `dist/` na produção. `--env-file` no lugar do dotenv |
| Rotas | `/api/:colecao` genérica: `POST` (201), `GET` (filtros por igualdade via query string), `GET /:id`, `PUT` (substitui o documento, mantendo `criado_em`), `PATCH` (`$set` só nos campos enviados; corpo vazio dá 400), `DELETE` (204). Só as 4 collections são aceitas |
| Arquitetura do backend (passo 10.8) | Camadas **routes → controller → service → repository**. `server.ts` é só a raiz do Express (cors, json, `app.use(router)`, erros, listen). `routes/index.ts` junta um router por collection (`usuarios.routes.ts` etc.) sob `/api` e exporta uma instância. **Um controller genérico** (`controllers/crud.controller.ts`: lê req, chama o service, responde status + JSON convertido), porque as 4 collections tratam o HTTP igual. **Services** com base comum (`crud.service.ts`: zod, privilégios, chama o repository) e um arquivo por collection com as regras próprias (`vendas.service.ts` tem a regra das vendas). **Repositories** com base genérica (`base.repository.ts`) e um por collection (`produtos.repository.ts` ganha `buscarPorIds`; `usuarios.repository.ts` também serve à identificação). Schemas zod em `schemas/` (um por collection, `comuns.ts`, `filtros.ts`); `middlewares/` (identificação e erros); `utils/` (db, env, dinheiro, erro-http, privilegios); `types/documentos.ts`; seed em `scripts/seed.ts`. Os services recebem o repository pelo tipo `Repositorio` (um `Pick` da `BaseRepository`), porque o TypeScript recusa `BaseRepository<Insumo>` onde se espera `BaseRepository<Document>`. Pastas em inglês, conteúdo em português. As rotas, respostas e regras **não mudaram** (front e `requests.http` iguais; a saída do executor foi comparada com a da versão anterior); só a mensagem do 404 de collection inexistente virou a genérica "Rota não encontrada" |
| Validação | **zod** no back (como no front): um esquema por collection valida e converte a entrada (`"22.00"` → centavos, ids → `ObjectId`), descarta campos desconhecidos (inclusive `_id` no corpo) e gera erros 400 em português (`z.locales.pt()`). E-mail normalizado em minúsculas; `estoque.atualizado_em` e `criado_em` são gerados pelo servidor. A saída converte `*_centavos` de volta para `"22.00"` em qualquer nível |
| Filtros | Query string → igualdade no Mongo, com ponto para campos aninhados (`?estoque.quantidade=6`, `?itens.produto_id=...`): dinheiro (`?preco=22.00` → `preco_centavos`), ids → `ObjectId`, `true`/`false` → booleano, só dígitos → número. Chaves com `$` são recusadas (evita injeção de operadores) |
| Regra de negócio | Em `vendas`, o atendente é o usuário do cabeçalho `X-Usuario-Id` (guarda `usuario_id` e cópia do nome; não muda ao editar). Cada item recebe `produto_id`, `quantidade`, `opcoes` (só os nomes) e `observacao`, e guarda cópia do nome do produto, o preço e os adicionais. Preços vêm sempre do banco: o que o cliente enviar é ignorado, **para qualquer perfil** (decisão revista no passo 10: nem Administrador nem Gerente definem preços numa venda). O `total` é sempre calculado pela API. **Edição** (PUT/PATCH com `itens`): item com o mesmo produto de antes mantém o preço registrado (mudar quantidade ou observação não muda o preço); item trocado por outro produto pega o preço atual; opção nova pega o preço atual, opção que já estava mantém o registrado. PATCH sem `itens` não recalcula. **Venda finalizada** (`ENTREGUE`, `PAGA` ou `CANCELADA`): itens, atendimento e mesa ficam travados; só PATCH de `status` e `forma_pagamento`, e o status não volta para `ABERTA`/`EM_PREPARO` (PUT recusado, 400). Regras do SQL da Unidade I: `mesa` obrigatória quando `tipo_atendimento` é `MESA`, `forma_pagamento` obrigatória quando `status` é `PAGA` (no PATCH, verificadas sobre o documento resultante). Retorna 400 se o produto não existe ou está inativo, se a opção não pertence ao produto, se a quantidade não é inteira positiva ou se não há itens. Não há baixa de estoque |
| Erros | `{ "erro": "..." }` com status 400 (dados inválidos), 401 (sem `X-Usuario-Id` ou usuário inexistente), 403 (usuário inativo ou sem privilégio), 404 (collection ou documento inexistente), 409 (duplicidade, erro 11000 do Mongo) e 500 |
| Identificação | Sem login (simplificação aceita para o trabalho acadêmico): o front envia o cabeçalho `X-Usuario-Id` com o usuário escolhido numa tela de seleção. Toda rota exige um usuário existente (senão 401) e ativo (senão 403: inativo não tem mais acesso ao sistema), exceto `GET /api/usuarios`, que a tela de seleção usa. Não é segurança real: qualquer um pode enviar o id de outro usuário |
| Privilégios | Perfis `Administrador` e `Gerente`. Só eles podem: definir ou alterar preços em `produtos` e `insumos` (`preco`, `preco_adicional`, `custo_unitario`; criar produto ou insumo conta como definir preço), criar/editar/excluir `usuarios`, e excluir `vendas`. Demais perfis recebem 403 |
| CORS | Pacote `cors`, liberando só a origem em `CORS_ORIGIN` |
| Segredos e configuração | Credenciais e variáveis sensíveis (`MONGODB_URI`, que no Atlas leva usuário e senha, `CORS_ORIGIN`, `PORT`, `VITE_API_URL`) ficam só no `.env`, ignorado pelo git (`.env` e `.env.*`). O código lê de `process.env` / `import.meta.env` sem valor padrão embutido e encerra com mensagem clara se a variável obrigatória faltar. O `.env.example` traz os nomes e valores locais sem credencial. No deploy, as variáveis são cadastradas nos painéis do Render e do Vercel |
| Frontend | React, Vite e TypeScript, react-router, Tailwind v4 (plugin `@tailwindcss/vite`) e shadcn/ui (primitivos **Radix**, preset **Nova**: ícones Lucide e fonte Geist, cor base **neutral**); **só tema escuro** (`class="dark"` fixo no `<html>`, sem `next-themes`; o Toaster usa `theme="dark"`); axios com o hook `useColecao` (sem cache: busca ao montar e de novo após cada escrita); react-hook-form com zod; toasts com sonner (o interceptor do axios transforma `{ erro }` em toast e rejeita com `ErroApi`); AlertDialog para confirmar exclusão; Skeleton durante o carregamento. Sem `VITE_API_URL`, a página mostra "Configuração incompleta" |
| Telas | Tela inicial de seleção do usuário (lista `GET /api/usuarios?ativo=true`; o id escolhido fica no **`localStorage`**, para continuar escolhido depois de fechar o navegador, e vai no cabeçalho `X-Usuario-Id` de todas as requisições). Depois: `/usuarios`, `/produtos`, `/insumos`, `/vendas` (tabela, com Dialog para criar e editar) e `/vendas/nova`; layout com sidebar mostrando o usuário atual. A ficha técnica aparece só para leitura |
| Tipos | Escritos duas vezes, no back e no front |
| Deploy | Render (Root Directory `backend`: build `npm install && npm run build`, start `npm start`, variáveis `MONGODB_URI` e `CORS_ORIGIN`). Vercel (Root Directory `frontend`, variável `VITE_API_URL`, `vercel.json` com rewrite para `index.html`). Migrate e seed rodados uma vez no Atlas, a partir do computador local |
| Script mongosh | `scripts/crud.mongosh.js`: os comandos puros do MongoDB (`insertOne`, `find`, `updateOne`, `deleteOne` etc.), para atender ao entregável 4 do enunciado ("arquivo contendo os comandos") e à demonstração direta no MongoDB. A pasta `scripts/` é montada no container em `/scripts` (somente leitura, pelo `docker-compose.yml`); roda com `docker exec restaurante-mongo mongosh restaurante_db --quiet /scripts/crud.mongosh.js` ou, dentro do mongosh, `load("/scripts/crud.mongosh.js")`. O `<` pela entrada padrão foi descartado porque o mongosh ecoa o prompt a cada linha. O script cria e remove os próprios documentos de demonstração, então pode ser repetido. É JavaScript porque o mongosh só executa JS |
| Repositório | `~/Codes/Projects/restaurante-nosql/` com git próprio. O relatório é copiado para `BD2/unidade2-nosql/Projeto BD2 - Unidade II - CRUD NoSQL.md` no vault (cabeçalho com links do Obsidian para o enunciado e a Unidade I), junto com `requests.http` e `crud.mongosh.js`. Ao alterar o README, refazer a cópia |

## Estrutura de pastas

```
restaurante-nosql/
├── PLANO.md
├── README.md                  ← relatório (copiado para o vault)
├── docker-compose.yml         ← só o serviço mongo (monta scripts/ em /scripts)
├── scripts/
│   └── crud.mongosh.js        ← comandos CRUD puros no mongosh (entregável 4)
├── backend/
│   ├── package.json  tsconfig.json  .env.example  requests.http
│   ├── migrate-mongo-config.js
│   ├── migrations/001-criar-colecoes.ts
│   └── src/                   ← camadas routes → controller → service → repository (detalhe abaixo)
└── frontend/                  ← fase 2
    ├── vercel.json  .env.example
    └── src/ (lib/api.ts, lib/env.ts, lib/usuarioAtual.ts, lib/dinheiro.ts, hooks/useColecao.ts, types.ts, layout, 5 páginas, components/ui do shadcn)
```

### Estrutura do backend (passo 10.8)

```
backend/src/
├── server.ts                    ← raiz do Express: cors, json, app.use(router), erros, listen
├── routes/                      ← index.ts (router central) + usuarios/produtos/insumos/vendas.routes.ts
├── controllers/crud.controller.ts
├── services/                    ← crud.service.ts (base) + usuarios/produtos/insumos/vendas.service.ts
├── repositories/                ← base.repository.ts + usuarios/produtos/insumos/vendas.repository.ts
├── schemas/                     ← comuns.ts, filtros.ts, usuarios/produtos/insumos/vendas.schema.ts
├── middlewares/                 ← identificacao.ts, erros.ts
├── utils/                       ← db.ts, env.ts, dinheiro.ts, erro-http.ts, privilegios.ts
├── types/documentos.ts
└── scripts/seed.ts              ← `npm run seed` aponta para cá
```

Fluxo: `POST /api/vendas` → `routes/index.ts` → `middlewares/identificacao.ts` → `routes/vendas.routes.ts` → `crud.controller.ts` → `vendas.service.ts` → `vendas.repository.ts` → MongoDB.

### Scripts do backend

| Script | Comando |
|---|---|
| `npm run dev` | `tsx watch --env-file=.env src/server.ts` |
| `npm run build` | `tsc` |
| `npm start` | `node dist/server.js` |
| `npm run migrate` | `tsx --env-file=.env node_modules/migrate-mongo/bin/migrate-mongo.js up` (o migrate-mongo 14 carrega as migrations `.ts` sob o `tsx`; o runner próprio não foi necessário) |
| `npm run seed` | `tsx --env-file=.env src/scripts/seed.ts` |
| `npm run migrate:atlas` e `npm run seed:atlas` | os mesmos comandos com `--env-file=.env.atlas`: rodam uma vez contra o Atlas a partir do computador local (o `.env.atlas` só tem `MONGODB_URI` e é ignorado pelo git) |

`engines.node` é `24.x`, a mesma versão usada no desenvolvimento, para o Render usar o mesmo Node. O `npm start` não lê `.env`: em produção as variáveis vêm do painel do Render.

## Relatório (`README.md`, em português)

1. Descrição: tema, problema e objetivo
2. Modelagem: tabela SQL → NoSQL, as 4 collections, exemplos de documentos e por que embutir ou referenciar
3. Como rodar: Docker → migrate → seed → API → front
4. CRUD: cada operação com requisição e resposta
5. Justificativas: centavos, rotas genéricas, regra do total, ausência de validators
6. Deploy
7. Limitações conhecidas

## Ordem de construção

Cada passo é mostrado e aprovado antes do seguinte.

### Fase 1 – obrigatória
- [x] 1. Git do repositório, `docker-compose.yml`, esqueleto do backend (`package.json`, `tsconfig`) e Mongo rodando
- [x] 2. Migration: testar o migrate-mongo com `.ts` (ou o runner próprio); collections e índices criados
- [x] 3. `seed.ts` com os dados da Unidade I
- [x] 4. `server.ts` com o CRUD genérico, a conversão de dinheiro e os erros
- [x] 5. Identificação por `X-Usuario-Id` (401/403) e privilégios de Administrador e Gerente (preços de produtos e insumos, gestão de usuários)
- [x] 6. Regra das `vendas` (atendente do cabeçalho, preços do banco ou do privilegiado, edição preservando preços, regras do SQL, total)
- [x] 7. `requests.http` cobrindo todas as operações (com o cabeçalho), executado contra o banco
- [x] 8. `scripts/crud.mongosh.js` com os comandos CRUD no mongosh, executado contra o banco
- [x] 9. `README.md` (relatório) e a cópia no vault

### Fase 2
- [x] 10. Frontend React
  - [x] 10.1 Scaffold: Vite, React, TypeScript, Tailwind, shadcn/ui (Radix, Nova, neutral, só escuro), react-router, `.env.example` e `vercel.json`
  - [x] 10.2 Camada de API: `lib/api.ts` (axios, `X-Usuario-Id`, erros em toast), `lib/usuarioAtual.ts` (localStorage), `lib/dinheiro.ts`, `types.ts` e `hooks/useColecao.ts`
  - [x] 10.3 Tela de seleção do usuário e layout com sidebar
  - [x] 10.4 `/usuarios`, `/produtos` e `/insumos` (Dialog, react-hook-form + zod, AlertDialog, Skeleton, privilégios na UI)
  - [x] 10.5 `/vendas` e `/vendas/nova`
  - [x] 10.6 Validação ponta a ponta, README ("Como rodar") e cópia no vault
  - [x] 10.7 Polimento da interface (visual da seleção, sidebar, tabelas e formulários). Até aqui o foco é só a parte funcional
  - [x] 10.8 Refatoração do backend em camadas (routes, controller, service, repository, schemas, middlewares, utils), sem mudar o comportamento. Validar com `tsc`, `requests.http` (64/64), script do mongosh e o front; atualizar README (seção 5.2 e árvore do repositório), PLANO e a cópia no vault; um commit `refactor:`
- [x] 11. Deploy: Atlas, Render e Vercel
  - [x] 11.1 Backend pronto para produção: `npm run build` e `npm start` testados (64/64 na API compilada), `engines.node` fixado e scripts `migrate:atlas` e `seed:atlas`
  - [x] 11.2 Push para o GitHub (`Isaque1600/TrabalhoBD2`, público; push com o e-mail atual do git, por decisão do usuário)
  - [x] 11.3 Atlas M0 (o usuário cria cluster, usuário do banco e acesso `0.0.0.0/0`, e grava a URI em `backend/.env.atlas`); rodar `migrate:atlas` e `seed:atlas`
  - [x] 11.4 Render (Web Service, Root Directory `backend`, variáveis `MONGODB_URI` e `CORS_ORIGIN`)
  - [x] 11.5 Vercel (Root Directory `frontend`, variável `VITE_API_URL`) e ajuste do `CORS_ORIGIN` no Render
  - [x] 11.6 Validar o `requests.http` contra a produção (64/64, mesma saída do local; seed rodado de novo depois) e preencher a seção 6 do README e a cópia no vault

URLs: front https://trabalhobd2-frontend-rose.vercel.app, API https://restaurante-nosql.onrender.com/api.

## Padrões assumidos

- Banco `restaurante_db`; API na porta `3000`; front na `5173`
- Imagem `mongo:8` com volume nomeado, para os dados sobreviverem a reinícios
- As 10 vendas mantêm as datas da Unidade I (setembro a novembro de 2026)
