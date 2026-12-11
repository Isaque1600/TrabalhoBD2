# Projeto Avaliativo – Banco de Dados II (Unidade II)
## CRUD com NoSQL: Sistema de Gestão para Restaurantes

- **Equipe:** _(preencher)_
- **SGBD:** MongoDB 8 (Docker no ambiente local; MongoDB Atlas no deploy)
- **Aplicação:** API REST em Node.js, Express 5 e TypeScript, com o driver oficial `mongodb`; front em React, Vite e TypeScript
- **Enunciado:** Projeto – Unidade II (BD II): Desenvolvimento de um CRUD com NoSQL
- **Código:** https://github.com/Isaque1600/TrabalhoBD2
- **Scripts:** [`scripts/crud.mongosh.js`](https://github.com/Isaque1600/TrabalhoBD2/blob/main/scripts/crud.mongosh.js) (comandos CRUD no MongoDB, completo no Apêndice A) e [`backend/requests.http`](https://github.com/Isaque1600/TrabalhoBD2/blob/main/backend/requests.http) (requisições CRUD à API)
- **Sistema publicado:** front em https://trabalhobd2-frontend-rose.vercel.app e API em https://restaurante-nosql.onrender.com/api (detalhes na seção 6)

---

## 1. Descrição do projeto

### Tema

O projeto reaproveita o **sistema de restaurante da Unidade I** (PostgreSQL) e o leva para um banco de dados **NoSQL orientado a documentos**, o MongoDB, como sugerido no enunciado.

### Problema

Um restaurante precisa controlar o cardápio (produtos com opções e adicionais), os ingredientes em estoque, os funcionários e as vendas, com os itens e o pagamento de cada uma. No modelo relacional da Unidade I, esses dados ficavam espalhados em **12 tabelas**. Montar uma única venda exigia juntar `venda`, `item_venda`, `item_venda_opcao`, `produto` e `usuario`.

### Objetivo do banco de dados

Guardar cada informação do restaurante como um **documento completo**, no formato em que ela é usada:

- um produto já traz as suas opções e a sua ficha técnica;
- um insumo já traz o seu estoque;
- uma venda já traz os seus itens, as opções escolhidas, os preços praticados e o total.

Esse formato permite ler e gravar uma venda inteira em uma única operação. Uma API REST faz o **CRUD completo** sobre as 4 collections e mantém as regras de negócio que, na Unidade I, eram feitas por procedures e triggers, como calcular o total da venda e usar os preços do cardápio.

---

## 2. Modelagem

### Das 12 tabelas para 4 collections

| Tabela da Unidade I (SQL) | No MongoDB | Como ficou |
|---|---|---|
| `usuario` | collection `usuarios` | documento próprio |
| `tipos` | campo `usuarios.perfil` | texto ("Garçom", "Gerente"…) |
| `produto` | collection `produtos` | documento próprio |
| `categoria` | campo `produtos.categoria` | texto ("Lanches", "Pizzas"…) |
| `produto_opcao` | `produtos.opcoes` | array embutido |
| `produto_insumo` (ficha técnica) | `produtos.ficha_tecnica` | array embutido, com referência `insumo_id` |
| `insumo` | collection `insumos` | documento próprio |
| `estoque` | `insumos.estoque` | objeto embutido |
| `venda` | collection `vendas` | documento próprio |
| `item_venda` | `vendas.itens` | array embutido, com referência `produto_id` |
| `item_venda_opcao` | `vendas.itens.opcoes` | array embutido dentro de cada item |
| `movimentacao_estoque` | não migrada | fora do escopo do CRUD (ver Limitações) |

### Diagrama

As setas cheias (losango) indicam dados **embutidos** no documento. As tracejadas indicam **referências** por `ObjectId` para outra collection.

```mermaid
classDiagram
    direction LR
    class usuarios {
        ObjectId _id
        String nome
        String email
        String perfil
        Boolean ativo
        Date criado_em
    }
    class insumos {
        ObjectId _id
        String nome
        String unidade
        Int custo_unitario_centavos
        Estoque estoque
    }
    class Estoque {
        <<embutido>>
        Double quantidade
        Double quantidade_minima
        Date atualizado_em
    }
    class produtos {
        ObjectId _id
        String nome
        String descricao
        String categoria
        Int preco_centavos
        Boolean ativo
        Opcao[] opcoes
        ItemFichaTecnica[] ficha_tecnica
    }
    class Opcao {
        <<embutido>>
        String nome
        Int preco_adicional_centavos
    }
    class ItemFichaTecnica {
        <<embutido>>
        ObjectId insumo_id
        Double quantidade
    }
    class vendas {
        ObjectId _id
        Atendente atendente
        Date data_venda
        String tipo_atendimento
        Int mesa
        String status
        String forma_pagamento
        ItemVenda[] itens
        Int total_centavos
    }
    class Atendente {
        <<embutido>>
        ObjectId usuario_id
        String nome
    }
    class ItemVenda {
        <<embutido>>
        ObjectId produto_id
        String nome
        Int quantidade
        Int preco_centavos
        String observacao
        Opcao[] opcoes
    }
    insumos *-- Estoque
    produtos *-- Opcao
    produtos *-- ItemFichaTecnica
    vendas *-- Atendente
    vendas *-- ItemVenda
    ItemVenda *-- Opcao
    ItemFichaTecnica ..> insumos : insumo_id
    Atendente ..> usuarios : usuario_id
    ItemVenda ..> produtos : produto_id
```

Índices únicos (criados pela migration): `usuarios.email`, `produtos.nome` e `insumos.nome`.

### As collections e exemplos de documentos

Os exemplos abaixo vêm do banco populado pelo seed, com os dados da Unidade I. Os `_id` mudam a cada carga e aparecem abreviados.

**`usuarios`**: os funcionários (6 no seed). O perfil, que antes ficava na tabela `tipos`, virou um campo de texto.

```js
{
  _id: ObjectId("…12b1"),
  nome: "Diego Alves",
  email: "diego@restaurante.com",
  perfil: "Garçom",
  ativo: true,
  criado_em: ISODate("2026-12-10T14:54:10.753Z")
}
```

**`insumos`**: os ingredientes (16 no seed), com o estoque embutido.

```js
{
  _id: ObjectId("…12b6"),
  nome: "Queijo muçarela",
  unidade: "KG",
  custo_unitario_centavos: 4200,
  estoque: { quantidade: 6, quantidade_minima: 3, atualizado_em: ISODate("2026-12-10T14:54:10.753Z") }
}
```

**`produtos`**: o cardápio (11 no seed), com as opções e a ficha técnica embutidas.

```js
{
  _id: ObjectId("…12c4"),
  nome: "X-Burger",
  descricao: "Pão, hambúrguer 150 g e queijo",
  categoria: "Lanches",
  preco_centavos: 2200,
  ativo: true,
  opcoes: [
    { nome: "Bacon extra", preco_adicional_centavos: 400 },
    { nome: "Queijo extra", preco_adicional_centavos: 300 }
  ],
  ficha_tecnica: [
    { insumo_id: ObjectId("…12b4"), quantidade: 1 },     // Pão de hambúrguer
    { insumo_id: ObjectId("…12b5"), quantidade: 1 },     // Hambúrguer 150 g
    { insumo_id: ObjectId("…12b6"), quantidade: 0.03 }   // Queijo muçarela (30 g)
  ]
}
```

**`vendas`**: as vendas (10 no seed, de setembro a novembro de 2026). Cada venda traz o atendente, os itens, as opções, os preços praticados e o total. Esta é uma venda de **delivery**, por isso não tem o campo `mesa`:

```js
{
  _id: ObjectId("…12d4"),
  atendente: { usuario_id: ObjectId("…12b0"), nome: "Carla Mendes" },
  data_venda: ISODate("2026-10-21T15:05:00.000Z"),     // 12:05 no horário de Brasília
  tipo_atendimento: "DELIVERY",
  status: "PAGA",
  forma_pagamento: "CREDITO",
  itens: [
    {
      produto_id: ObjectId("…12c5"), nome: "X-Bacon", quantidade: 3, preco_centavos: 2700,
      opcoes: [ { nome: "Ovo", preco_adicional_centavos: 250 } ]
    },
    { produto_id: ObjectId("…12cb"), nome: "Suco de Laranja", quantidade: 2, preco_centavos: 900, opcoes: [] }
  ],
  total_centavos: 10650      // 3 × (27,00 + 2,50) + 2 × 9,00 = R$ 106,50
}
```

### Por que embutir ou referenciar

A regra usada foi **embutir o que pertence ao documento e só existe junto com ele; referenciar o que tem vida própria**.

| Dado | Decisão | Motivo |
|---|---|---|
| Opções do produto | embutir | só existem dentro do produto e são sempre lidas junto com ele |
| Estoque do insumo | embutir | é uma relação 1 para 1: cada insumo tem exatamente um saldo |
| Itens e opções da venda | embutir | uma venda é lida e gravada inteira; os itens não existem fora dela |
| Perfil e categoria | campo de texto | são só um nome; uma collection própria só obrigaria a fazer junções |
| Insumo na ficha técnica | referência (`insumo_id`) | o insumo tem vida própria: estoque, custo e uso em vários produtos |
| Produto no item da venda | referência (`produto_id`) **e cópia** de nome e preço | a referência liga a venda ao produto; a cópia preserva o que foi vendido, mesmo que o produto mude de preço, seja renomeado ou excluído |
| Atendente da venda | referência (`usuario_id`) **e cópia** do nome | mesma ideia: o histórico continua legível sem precisar buscar o usuário |

A cópia de nomes e preços é uma **desnormalização** proposital. Ela troca um pouco de repetição por leituras simples e por um histórico que não muda. Na Unidade I, o mesmo papel era feito pelo `preco_unitario` gravado em `item_venda`.

### Tipos de dados usados (requisito 4.1)

Os tipos foram conferidos no banco com o operador `$type`:

| Tipo BSON | Onde aparece |
|---|---|
| `string` | `nome`, `email`, `perfil`, `categoria`, `unidade`, `status`, `observacao`… |
| `int` | valores em centavos (`preco_centavos`, `total_centavos`…), `quantidade` dos itens, `mesa` |
| `double` | quantidades fracionadas do estoque e da ficha técnica (0.03 kg de queijo, 1.2 kg de bacon) |
| `bool` | `ativo` em usuários e produtos |
| `date` | `criado_em`, `data_venda`, `estoque.atualizado_em` |
| `objectId` | `_id` e as referências `insumo_id`, `produto_id` e `atendente.usuario_id` |
| `array` | `opcoes`, `ficha_tecnica`, `itens` e `itens.opcoes` |
| `object` | `estoque`, `atendente` e cada elemento dos arrays |

**Documentos flexíveis.** Os documentos de uma mesma collection não precisam ter os mesmos campos. No SQL, `mesa`, `forma_pagamento` e `observacao` ficavam `NULL`. Aqui, eles simplesmente **não existem** no documento quando não se aplicam: 3 das 10 vendas não têm `mesa` e 2 não têm `forma_pagamento`. Pelo mesmo motivo, `estoque.quantidade` guarda `int` em alguns documentos e `double` em outros, sem nenhuma alteração de estrutura.

---

## 3. Como rodar

**Pré-requisitos:** Docker e Node.js (desenvolvido e testado no Node 24).

```bash
# 1. Sobe o MongoDB 8 em um container (porta 27017, dados no volume mongo-data)
docker compose up -d

# 2. Configura o backend: o .env guarda a URI do banco, a porta e a origem do front
cd backend
cp .env.example .env
npm install

# 3. Cria as collections e os índices únicos (migration 001)
npm run migrate

# 4. Popula o banco com os dados da Unidade I
npm run seed

# 5. Sobe a API em http://localhost:3000
npm run dev

# 6. Em outro terminal, a partir da raiz do repositório, configura e sobe o front em http://localhost:5173
cd frontend
cp .env.example .env
npm install
npm run dev
```

| Script | O que faz |
|---|---|
| `npm run migrate` | aplica as migrations pendentes com o `migrate-mongo` (o controle fica na collection `changelog`) |
| `npm run seed` | apaga e recarrega os documentos das 4 collections |
| `npm run dev` | API em modo de desenvolvimento, reiniciando a cada alteração |
| `npm run build` e `npm start` | compila o TypeScript para `dist/` e roda a versão de produção |

No front (`frontend/`): `npm run dev` sobe o Vite com recarga automática, e `npm run build` gera a versão de produção em `dist/`.

**Variáveis de ambiente** (arquivos `.env`, nunca versionados): no backend, `MONGODB_URI` (com o nome do banco no caminho, ex.: `…/restaurante_db`), `PORT` e `CORS_ORIGIN` (a origem do front, `http://localhost:5173`); no front, `VITE_API_URL` (o endereço da API, `http://localhost:3000/api`). Credenciais e configurações ficam só no `.env`. O código não traz valores padrão: a API encerra com uma mensagem clara se faltar uma variável, e o front mostra a tela "Configuração incompleta".

**Testar o CRUD:**

- **Pela API:** abra `backend/requests.http` no VS Code com a extensão **REST Client** e execute as requisições de cima para baixo. São 64 requisições, e o título de cada uma traz o status esperado.
- **Pelo front:** abra `http://localhost:5173`, escolha o usuário na tela inicial e use as páginas de vendas, produtos, insumos e usuários. O que cada perfil pode fazer segue os privilégios da seção 5.5.
- **Direto no MongoDB:** `docker exec restaurante-mongo mongosh restaurante_db --quiet /scripts/crud.mongosh.js` ou, dentro do mongosh, `load("/scripts/crud.mongosh.js")`.

Os dois arquivos criam e apagam os próprios documentos, então podem ser executados várias vezes sem alterar os dados do seed.

---

## 4. Operações CRUD

As operações foram implementadas de duas formas: pela **API REST** (`backend/requests.http`) e por **comandos diretos no MongoDB** (`scripts/crud.mongosh.js`).

### 4.1 Pela API

As 4 collections respondem às mesmas rotas:

| Operação | Rota | Resposta |
|---|---|---|
| Create | `POST /api/:colecao` | 201 e o documento criado |
| Read (lista) | `GET /api/:colecao?campo=valor` | 200 e um array |
| Read (um) | `GET /api/:colecao/:id` | 200, ou 404 |
| Update (substituir) | `PUT /api/:colecao/:id` | 200 e o documento novo |
| Update (parcial) | `PATCH /api/:colecao/:id` | 200 e o documento atualizado |
| Delete | `DELETE /api/:colecao/:id` | 204 |

`:colecao` aceita `usuarios`, `produtos`, `insumos` e `vendas`. Qualquer outro nome responde 404 (`Rota não encontrada`). Toda requisição leva o cabeçalho `X-Usuario-Id` com o id de um usuário ativo (ver 5.5).

**Na API, o dinheiro é texto com duas casas** (`"22.00"`), tanto na entrada quanto na saída. A API converte esse texto de e para os centavos gravados no banco.

**Filtros (Read).** Cada parâmetro da query string vira uma condição de igualdade, e o ponto acessa campos aninhados ou dentro de arrays:

| Exemplo | Filtro gerado no MongoDB |
|---|---|
| `?categoria=Pizzas` | `{ categoria: "Pizzas" }` |
| `?preco=22.00` | `{ preco_centavos: 2200 }` |
| `?ativo=true`, `?mesa=3` | booleano e número, não texto |
| `?estoque.quantidade=6` | campo dentro do objeto embutido |
| `?opcoes.nome=Borda%20recheada` | produtos que têm essa opção no array |
| `?itens.produto_id=<id>` | vendas com esse produto (o id vira `ObjectId`) |

Chaves com `$` são recusadas, para impedir a injeção de operadores do Mongo como `$where`.

#### Create: o garçom registra uma venda

O cliente envia **só os produtos, as quantidades e os nomes das opções**. A API busca nomes e preços no banco, calcula o total e registra quem atendeu e quando.

```http
POST /api/vendas
X-Usuario-Id: <id do garçom Diego>
Content-Type: application/json

{
  "tipo_atendimento": "MESA",
  "mesa": 3,
  "itens": [
    { "produto_id": "<id do X-Burger>", "quantidade": 2, "opcoes": ["Bacon extra"], "observacao": "sem cebola" },
    { "produto_id": "<id do Refrigerante Lata>", "quantidade": 1 }
  ]
}
```

Resposta `201 Created`:

```json
{
  "tipo_atendimento": "MESA",
  "mesa": 3,
  "status": "ABERTA",
  "itens": [
    {
      "produto_id": "6b1abd121912564e010d12c4",
      "nome": "X-Burger",
      "quantidade": 2,
      "preco": "22.00",
      "observacao": "sem cebola",
      "opcoes": [{ "nome": "Bacon extra", "preco_adicional": "4.00" }]
    },
    { "produto_id": "6b1abd121912564e010d12ca", "nome": "Refrigerante Lata", "quantidade": 1, "preco": "6.50", "opcoes": [] }
  ],
  "total": "58.50",
  "atendente": { "usuario_id": "6b1abd121912564e010d12b1", "nome": "Diego Alves" },
  "data_venda": "2026-12-10T15:01:45.212Z",
  "_id": "6b1abed94556fb5492a2aa07"
}
```

#### Read: um produto pelo id

```http
GET /api/produtos/6b1abd121912564e010d12c4
X-Usuario-Id: <id do garçom Diego>
```

Resposta `200 OK`:

```json
{
  "_id": "6b1abd121912564e010d12c4",
  "nome": "X-Burger",
  "descricao": "Pão, hambúrguer 150 g e queijo",
  "categoria": "Lanches",
  "preco": "22.00",
  "ativo": true,
  "opcoes": [
    { "nome": "Bacon extra", "preco_adicional": "4.00" },
    { "nome": "Queijo extra", "preco_adicional": "3.00" }
  ],
  "ficha_tecnica": [
    { "insumo_id": "6b1abd121912564e010d12b4", "quantidade": 1 },
    { "insumo_id": "6b1abd121912564e010d12b5", "quantidade": 1 },
    { "insumo_id": "6b1abd121912564e010d12b6", "quantidade": 0.03 }
  ]
}
```

#### Update parcial (PATCH): fechar a conta

O PATCH aplica um `$set` só nos campos enviados. Aqui, a venda ganha o campo `forma_pagamento`, que ela não tinha.

```http
PATCH /api/vendas/6b1abed94556fb5492a2aa07
X-Usuario-Id: <id do garçom Diego>
Content-Type: application/json

{ "status": "PAGA", "forma_pagamento": "PIX" }
```

Resposta `200 OK` (trecho): `{ "_id": "6b1abed94556fb5492a2aa07", "status": "PAGA", "forma_pagamento": "PIX", "total": "58.50", … }`

#### Update completo (PUT)

O PUT substitui o documento inteiro pelo que foi enviado, com `replaceOne`. Os campos gerados pelo servidor são mantidos: `criado_em` nos usuários e o atendente e a data original nas vendas. Os exemplos completos estão em `requests.http`.

#### Delete

```http
DELETE /api/vendas/6b1abed94556fb5492a2aa07
X-Usuario-Id: <id do garçom Diego>
```

Resposta `403 Forbidden`: `{ "erro": "Apenas Administrador ou Gerente pode excluir documentos de \"vendas\"" }`. Feita pela administradora, a mesma requisição responde `204 No Content`.

#### Erros

Todos os erros seguem o formato `{ "erro": "mensagem" }`:

| Status | Quando |
|---|---|
| 400 | dados inválidos, id mal formado, JSON inválido ou regra de negócio violada |
| 401 | sem o cabeçalho `X-Usuario-Id`, ou com um usuário inexistente |
| 403 | usuário inativo ou sem o privilégio necessário |
| 404 | collection, documento ou rota inexistente |
| 409 | valor repetido em um índice único (erro 11000 do MongoDB) |
| 500 | erro inesperado |

Exemplo de 400: `POST /api/produtos` com `"preco": "15,90"` responde `{ "erro": "preco: valor inválido: use reais com até 2 casas decimais, ex.: \"22.00\"" }`.

### 4.2 Direto no MongoDB (mongosh)

O script `scripts/crud.mongosh.js` demonstra as mesmas operações com os comandos nativos do MongoDB:

| Operação | Comandos demonstrados |
|---|---|
| Estrutura | `db.getCollectionNames()`, `getIndexes()`, `countDocuments()` |
| Create | `insertOne` (usuário, venda) e `insertMany` (insumos com estoque embutido, produtos com arrays e referências) |
| Read | `find` com projeção; igualdade; elemento de array (`"opcoes.nome"`); campo aninhado com `$gt`; `$in`; `$elemMatch`; intervalo de datas; `$exists`; `sort` e `limit`; `findOne`; resolução de referência com `$in` nos `insumo_id` |
| Update | `updateOne` com `$set`, `$push` e `$pull` (arrays), `$inc` em campo aninhado, operador posicional `$` (`"itens.$.quantidade"`), `$set` de um campo novo e `$unset`; `updateMany`; `replaceOne` |
| Delete | `deleteOne` e `deleteMany` |

Trecho (o script completo está no Apêndice A):

```js
// Read: vendas com algum item de quantidade 3 ou mais
db.vendas.find({ itens: { $elemMatch: { quantidade: { $gte: 3 } } } })

// Update: muda a quantidade de um item dentro do array e soma o valor ao total
db.vendas.updateOne(
  { _id: venda.insertedId, "itens.produto_id": batataFritaId },
  { $set: { "itens.$.quantidade": 2 }, $inc: { total_centavos: 1500 } }
)
```

---

## 5. Abordagens escolhidas e justificativas

### 5.1 Dinheiro em centavos

No banco, os valores monetários são **inteiros em centavos** (`preco_centavos: 2200`). Números de ponto flutuante não representam valores como 0,29 com exatidão: `0.29 * 100` dá `28.999999999999996`. Com inteiros, as somas do total são exatas. Na API, o valor circula como texto com duas casas (`"22.00"`), e a conversão é feita com a biblioteca `decimal.js`. Assim, o front nunca trabalha com centavos crus nem com ponto flutuante.

### 5.2 Backend em camadas

O backend é dividido em camadas, e cada uma tem uma responsabilidade só:

| Camada | Pasta | Responsabilidade |
|---|---|---|
| Rotas | `routes/` | ligam cada caminho e método HTTP a uma ação do controller; há um arquivo por collection, e o `index.ts` junta os quatro sob `/api` |
| Controller | `controllers/` | lê a requisição (id, corpo, filtros e usuário), chama o service e responde com o status e o JSON no formato da API |
| Service | `services/` | regras de negócio: valida a entrada com zod, verifica os privilégios e monta o documento a gravar |
| Repository | `repositories/` | a única camada que fala com o MongoDB (`find`, `insertOne`, `findOneAndUpdate`…) |

Em volta delas ficam os **schemas** (validação com zod), os **middlewares** (identificação do usuário e tratamento de erros) e os **utils** (conexão, variáveis de ambiente, dinheiro, privilégios). O `server.ts` só configura o Express e liga o router.

Um `POST /api/vendas` percorre: `routes/index.ts` → `middlewares/identificacao.ts` → `routes/vendas.routes.ts` → `controllers/crud.controller.ts` → `services/vendas.service.ts` → `repositories/vendas.repository.ts` → MongoDB.

Como as 4 collections tratam o HTTP do mesmo jeito, existe **um único controller genérico**, e o CRUD comum fica numa **base** (`crud.service.ts` e `base.repository.ts`). Cada collection tem o próprio service, que informa o esquema, os campos gerados pelo servidor e as regras de privilégio. Só as vendas acrescentam uma regra própria: o `vendas.service.ts` busca os preços no banco e calcula o total. Assim, o CRUD não se repete quatro vezes, e o que é específico de cada collection fica num lugar fácil de achar.

### 5.3 PUT e PATCH

- **PUT** substitui o documento inteiro (`replaceOne`). É a semântica de "o documento agora é este".
- **PATCH** altera só os campos enviados (`$set`). É o caso comum, como mudar o status de uma venda ou o estoque de um insumo, sem precisar reenviar todo o documento.

### 5.4 Validação na API, sem `$jsonSchema` no banco

O MongoDB permite validar documentos com `$jsonSchema`, mas isso não foi usado, para manter os documentos flexíveis, que é uma das características do NoSQL. A validação acontece **na entrada da API**, com a biblioteca **zod**, que também valida os formulários do front. Cada esquema:

- verifica os tipos e os formatos (e-mail, dinheiro, id, unidade, status…), com mensagens em português;
- **converte** o formato da API para o do banco (`"22.00"` → `2200`, id em texto → `ObjectId`, data em texto → `Date`);
- descarta campos desconhecidos, como um `_id` ou uma `senha` enviados no corpo.

O banco garante apenas o que é estrutural: os **índices únicos** de e-mail e de nomes, criados por migration.

### 5.5 Identificação do usuário e privilégios

O projeto **não tem login**. Essa simplificação foi aceita porque o sistema é só para a apresentação da atividade. O front mostra uma tela para escolher o usuário, e o id escolhido segue no cabeçalho `X-Usuario-Id` de todas as requisições. A API:

- recusa requisições sem o cabeçalho ou com um usuário inexistente (401);
- recusa **usuários inativos**, que não têm mais acesso ao sistema (403);
- libera sem cabeçalho apenas `GET /api/usuarios`, que a tela de seleção usa.

Os perfis **Administrador** e **Gerente** são privilegiados. Só eles podem:

- definir ou alterar preços de produtos e insumos (`preco`, `preco_adicional` e `custo_unitario`), o que inclui criar um produto ou insumo;
- criar, editar e excluir usuários; sem isso, um garçom poderia promover a si mesmo a Administrador;
- excluir vendas.

Os demais perfis (Caixa, Garçom e Cozinha) recebem 403 nessas operações, mas podem, por exemplo, mudar a descrição de um produto, atualizar o estoque e registrar e editar vendas.

### 5.6 Regra das vendas

Na Unidade I, triggers preenchiam o preço do item e recalculavam o total. No MongoDB não há triggers nesse formato, então a regra fica na API:

1. **Os preços vêm do banco.** O cliente envia `produto_id`, `quantidade`, os nomes das `opcoes` e uma `observacao`. Qualquer preço ou total enviado é ignorado, qualquer que seja o perfil: nem Administrador nem Gerente definem preços em uma venda. Assim, o valor cobrado sempre corresponde ao cadastrado no banco.
2. **O total é sempre calculado pela API:** a soma de `quantidade × (preço + adicionais)`.
3. **O atendente é quem está identificado no cabeçalho.** Ele não muda ao editar a venda.
4. **Editar a venda preserva os preços registrados.** Um item que continua com o mesmo produto mantém o preço da época da venda, mesmo que só a quantidade ou a observação mudem. Um produto trocado por outro, ou uma opção acrescentada, entra pelo preço atual. Um PATCH sem `itens` não recalcula nada.
5. **As regras dos `CHECK` do SQL viraram validações:** `mesa` é obrigatória quando o atendimento é `MESA`, e `forma_pagamento` quando o status é `PAGA`. No PATCH, as duas valem para o documento resultante.
6. **Venda finalizada fica travada.** Com o status `ENTREGUE`, `PAGA` ou `CANCELADA`, os itens, o atendimento e a mesa não mudam mais. Só um PATCH de `status` e `forma_pagamento` é aceito, e o status não volta para `ABERTA` ou `EM_PREPARO`. Assim, um delivery entregue ainda pode ser marcado como pago, e a forma de pagamento pode ser corrigida. O PUT de uma venda finalizada é recusado.
7. **Recusa (400):** produto inexistente ou inativo, opção que não pertence ao produto, quantidade que não é inteira e positiva, venda sem itens e alteração proibida em venda finalizada.

### 5.7 Migrations

O MongoDB não tem migrations nativas. O `migrate-mongo` foi usado para versionar a criação das collections e dos índices (`backend/migrations/001-criar-colecoes.ts`). Ele registra o que já foi aplicado na collection `changelog` e permite desfazer com `down`.

---

## 6. Deploy

O sistema está publicado em três serviços gratuitos:

| Parte | Serviço | Endereço |
|---|---|---|
| Front | **Vercel** | https://trabalhobd2-frontend-rose.vercel.app |
| API | **Render** | https://restaurante-nosql.onrender.com/api (ex.: [`/api/usuarios`](https://restaurante-nosql.onrender.com/api/usuarios)) |
| Banco | **MongoDB Atlas** (cluster M0) | banco `restaurante_db` |
| Código | **GitHub** | https://github.com/Isaque1600/TrabalhoBD2 |

**A API demora no primeiro acesso.** O plano gratuito do Render desliga o serviço depois de cerca de 15 minutos sem uso, e a primeira requisição depois disso leva uns 50 segundos. Antes de uma demonstração, abra o link de `/api/usuarios` e espere a resposta.

### Como cada serviço foi configurado

Os três serviços leem a configuração das **variáveis de ambiente cadastradas no painel**. Nenhuma credencial está no código ou no repositório.

| Serviço | Configuração |
|---|---|
| Atlas | cluster M0, um usuário do banco e acesso de rede liberado para `0.0.0.0/0` (o Render gratuito não tem IP fixo) |
| Render | Web Service com Root Directory `backend`, build `npm install && npm run build` e start `npm start` (o `node dist/server.js` compilado). Variáveis: `MONGODB_URI` (a URI do Atlas, com usuário e senha) e `CORS_ORIGIN` (a URL do Vercel). A porta (`PORT`) é definida pelo próprio Render, e a versão do Node vem do `engines.node` do `package.json` (`24.x`) |
| Vercel | projeto Vite com Root Directory `frontend`. Variável: `VITE_API_URL` (a URL da API no Render, terminando em `/api`). O `vercel.json` redireciona qualquer caminho para o `index.html`, para que abrir `/vendas` direto funcione |

O **CORS** da API só aceita requisições vindas da origem em `CORS_ORIGIN`, que é o endereço do front no Vercel.

### Banco no Atlas

A migration e o seed foram rodados **uma vez, a partir do computador local**, apontando para o Atlas. A URI fica num arquivo `backend/.env.atlas`, que o git ignora:

```bash
cd backend
npm run migrate:atlas   # cria as 4 collections e os índices únicos
npm run seed:atlas      # popula com os dados da Unidade I
```

### Validação

O `requests.http` foi executado contra a API publicada, trocando a variável `@api` pelo endereço do Render. As 64 requisições responderam com o status esperado, e com as mesmas mensagens do ambiente local. Depois, o `seed:atlas` foi rodado de novo, para o banco voltar aos dados originais.

---

## 7. Limitações conhecidas

- **Não há autenticação real.** O cabeçalho `X-Usuario-Id` pode ser preenchido com o id de qualquer usuário. É uma simplificação para a apresentação. Um sistema real precisaria de login com senha e token.
- **Não há baixa de estoque.** Na Unidade I, um trigger dava baixa nos insumos a cada item vendido. Aqui, o estoque só muda pelo CRUD de insumos, e a `movimentacao_estoque` não foi migrada.
- **Não há integridade referencial ao excluir.** Excluir um produto ou insumo não verifica se ele aparece em vendas ou fichas técnicas. As vendas antigas continuam legíveis porque guardam uma cópia do nome e dos preços.
- **Não há transações.** Cada operação grava um único documento, o que no MongoDB já é atômico. Operações que envolvam vários documentos não foram necessárias.
- **O PATCH não remove campos.** Ele só define valores com `$set`. Para tirar um campo opcional, use o PUT.
- **Os filtros da API são só de igualdade.** Consultas com intervalos e operadores aparecem no script do mongosh.
- **A API publicada "dorme".** No plano gratuito do Render, a primeira requisição depois de um período sem uso leva cerca de 50 segundos (ver seção 6).

---

## Requisitos do enunciado

| Requisito | Onde foi atendido |
|---|---|
| 4.1 Criar um banco de dados | `restaurante_db` (seção 3) |
| 4.1 Criar todas as collections | `usuarios`, `produtos`, `insumos` e `vendas`, pela migration `001` |
| 4.1 Documentos com diferentes tipos de dados | string, int, double, bool, date, objectId, array e object (seção 2) |
| 4.1 Arrays em pelo menos uma collection | `produtos.opcoes`, `produtos.ficha_tecnica`, `vendas.itens` e `vendas.itens.opcoes` |
| 4.1 Pelo menos 2 documentos por collection | 6 usuários, 11 produtos, 16 insumos e 10 vendas (seed) |
| 4.2 Create, Read, Update e Delete | API (seção 4.1) e mongosh (seção 4.2) |
| 4.2 Explicar as abordagens escolhidas | seção 5 |
| 5.1 Descrição do projeto | seção 1 |
| 5.2 Modelagem | seção 2 |
| 5.3 Banco criado e collections implementadas | [`docker-compose.yml`](https://github.com/Isaque1600/TrabalhoBD2/blob/main/docker-compose.yml), [`backend/migrations/`](https://github.com/Isaque1600/TrabalhoBD2/tree/main/backend/migrations) e [`backend/src/scripts/seed.ts`](https://github.com/Isaque1600/TrabalhoBD2/blob/main/backend/src/scripts/seed.ts); em produção, no MongoDB Atlas (seção 6) |
| 5.4 Scripts com os comandos | [`scripts/crud.mongosh.js`](https://github.com/Isaque1600/TrabalhoBD2/blob/main/scripts/crud.mongosh.js) (MongoDB; completo no Apêndice A) e [`backend/requests.http`](https://github.com/Isaque1600/TrabalhoBD2/blob/main/backend/requests.http) (API) |
| 5.5 Apresentação | demonstração com o `crud.mongosh.js`, o `requests.http` e o front |

### Estrutura do repositório

```
restaurante-nosql/
├── README.md                ← este relatório
├── docker-compose.yml       ← MongoDB 8 (monta scripts/ em /scripts)
├── scripts/
│   └── crud.mongosh.js      ← comandos CRUD no mongosh
├── backend/
│   ├── requests.http        ← requisições CRUD à API (REST Client)
│   ├── migrations/          ← 001-criar-colecoes.ts
│   └── src/                 ← camadas: routes → controller → service → repository (seção 5.2)
│       ├── server.ts        ← raiz do Express: CORS, JSON, router e erros
│       ├── routes/          ← index.ts (/api) e um arquivo por collection
│       ├── controllers/     ← crud.controller.ts, genérico para as 4 collections
│       ├── services/        ← crud.service.ts (base) e um por collection; vendas.service.ts tem a regra das vendas
│       ├── repositories/    ← base.repository.ts e um por collection (acesso ao MongoDB)
│       ├── schemas/         ← validação e conversão com zod, filtros da query string
│       ├── middlewares/     ← identificação (X-Usuario-Id) e tratamento de erros
│       ├── utils/           ← conexão, variáveis de ambiente, dinheiro, ErroHttp e privilégios
│       ├── types/           ← formato dos documentos no banco
│       └── scripts/seed.ts  ← dados da Unidade I
└── frontend/                ← React, Vite, TypeScript, Tailwind e shadcn/ui
    └── src/
        ├── lib/api.ts       ← axios: X-Usuario-Id e erros em toast
        ├── hooks/           ← useColecao: listar, criar, editar e excluir uma collection
        ├── components/      ← layout, seleção do usuário, formulário de venda
        └── pages/           ← vendas, nova venda, produtos, insumos e usuários
```

---

## Apêndice A: script `crud.mongosh.js`

O script completo, com os comandos nativos do MongoDB para a estrutura do banco e para as quatro operações do CRUD (seção 4.2). Ele cria e apaga os próprios documentos, então pode ser executado várias vezes sem alterar os dados do seed. Para rodar: `docker exec restaurante-mongo mongosh restaurante_db --quiet /scripts/crud.mongosh.js`.

```js
// Comandos CRUD do MongoDB (mongosh) para o banco do restaurante.
//
// Rodar com o banco já migrado e populado (npm run migrate && npm run seed).
// A pasta scripts/ é montada no container em /scripts (docker-compose.yml):
//   docker exec restaurante-mongo mongosh restaurante_db --quiet /scripts/crud.mongosh.js
// Ou, dentro do mongosh (docker exec -it restaurante-mongo mongosh restaurante_db):
//   load("/scripts/crud.mongosh.js")
//
// O script cria documentos de demonstração e os remove no fim, então pode ser
// rodado várias vezes sem alterar os dados do seed.
// Dinheiro é guardado como inteiro em centavos: 2490 = R$ 24,90.

const titulo = (texto) => print(`\n==================== ${texto}`);
const passo = (texto) => print(`\n--- ${texto}`);
const COLECOES = ["usuarios", "produtos", "insumos", "vendas"];

// Remove sobras de uma execução anterior interrompida.
db.vendas.deleteMany({ "atendente.nome": "Gabriela Nunes" });
db.produtos.deleteMany({ nome: { $in: ["X-Salada", "Batata Frita"] } });
db.insumos.deleteMany({ nome: { $in: ["Alface", "Batata"] } });
db.usuarios.deleteMany({ email: "gabriela@restaurante.com" });

// ============================================================ estrutura
titulo("ESTRUTURA DO BANCO");

passo("Banco atual e collections");
print(db.getName());
printjson(db.getCollectionNames().filter((c) => COLECOES.includes(c)).sort());

passo("Índices de cada collection (os únicos evitam e-mail e nomes repetidos)");
for (const c of COLECOES) {
  print(`${c}: ${db.getCollection(c).getIndexes().map((i) => i.name + (i.unique ? " (único)" : "")).join(", ")}`);
}

passo("Quantidade de documentos");
for (const c of COLECOES) print(`${c}: ${db.getCollection(c).countDocuments()}`);

// ============================================================ create
titulo("CREATE (inserção)");

passo("insertOne: usuário (texto, booleano e data)");
const usuario = db.usuarios.insertOne({
  nome: "Gabriela Nunes",
  email: "gabriela@restaurante.com",
  perfil: "Caixa",
  ativo: true,
  criado_em: new Date(),
});
printjson(usuario);

passo("insertMany: dois insumos com o estoque como objeto embutido (números decimais)");
const insumos = db.insumos.insertMany([
  {
    nome: "Alface",
    unidade: "KG",
    custo_unitario_centavos: 850,
    estoque: { quantidade: 2.5, quantidade_minima: 1, atualizado_em: new Date() },
  },
  {
    nome: "Batata",
    unidade: "KG",
    custo_unitario_centavos: 600,
    estoque: { quantidade: 20, quantidade_minima: 5, atualizado_em: new Date() },
  },
]);
printjson(insumos);
const alfaceId = insumos.insertedIds[0];
const batataId = insumos.insertedIds[1];
const paoId = db.insumos.findOne({ nome: "Pão de hambúrguer" })._id;

passo("insertMany: produtos com arrays embutidos (opções) e referências a insumos (ficha técnica)");
const produtos = db.produtos.insertMany([
  {
    nome: "X-Salada",
    descricao: "Pão, hambúrguer 150 g, queijo e alface",
    categoria: "Lanches",
    preco_centavos: 2490,
    ativo: true,
    opcoes: [
      { nome: "Bacon extra", preco_adicional_centavos: 400 },
      { nome: "Sem tomate", preco_adicional_centavos: 0 },
    ],
    ficha_tecnica: [
      { insumo_id: paoId, quantidade: 1 },
      { insumo_id: alfaceId, quantidade: 0.05 },
    ],
  },
  {
    nome: "Batata Frita",
    categoria: "Porções", // sem descrição: os documentos não precisam ter os mesmos campos
    preco_centavos: 1500,
    ativo: true,
    opcoes: [],
    ficha_tecnica: [{ insumo_id: batataId, quantidade: 0.3 }],
  },
]);
printjson(produtos);
const xSaladaId = produtos.insertedIds[0];
const batataFritaId = produtos.insertedIds[1];

passo("insertOne: venda de balcão (sem mesa) com itens embutidos, cópia dos preços e referências");
// total = 2 × (24,90 + 4,00) + 1 × 15,00 = 72,80
const venda = db.vendas.insertOne({
  atendente: { usuario_id: usuario.insertedId, nome: "Gabriela Nunes" },
  data_venda: new Date(),
  tipo_atendimento: "BALCAO",
  status: "ABERTA",
  itens: [
    {
      produto_id: xSaladaId,
      nome: "X-Salada",
      quantidade: 2,
      preco_centavos: 2490,
      observacao: "sem cebola",
      opcoes: [{ nome: "Bacon extra", preco_adicional_centavos: 400 }],
    },
    { produto_id: batataFritaId, nome: "Batata Frita", quantidade: 1, preco_centavos: 1500, opcoes: [] },
  ],
  total_centavos: 7280,
});
printjson(db.vendas.findOne({ _id: venda.insertedId }));

// ============================================================ read
titulo("READ (consulta)");

passo("find por igualdade, com projeção: nome e preço das pizzas");
printjson(db.produtos.find({ categoria: "Pizzas" }, { _id: 0, nome: 1, preco_centavos: 1 }).toArray());

passo("find por um elemento de array: produtos que oferecem a opção 'Borda recheada'");
printjson(db.produtos.find({ "opcoes.nome": "Borda recheada" }, { _id: 0, nome: 1 }).toArray());

passo("find em campo aninhado com $gt e ordenação: insumos com mais de 30 em estoque");
printjson(
  db.insumos
    .find({ "estoque.quantidade": { $gt: 30 } }, { _id: 0, nome: 1, unidade: 1, "estoque.quantidade": 1 })
    .sort({ "estoque.quantidade": -1 })
    .toArray(),
);

passo("find com $in: vendas pagas no PIX ou no débito");
printjson(
  db.vendas
    .find({ status: "PAGA", forma_pagamento: { $in: ["PIX", "DEBITO"] } }, { _id: 0, data_venda: 1, forma_pagamento: 1, total_centavos: 1 })
    .toArray(),
);

passo("find com $elemMatch: vendas com algum item de quantidade 3 ou mais");
printjson(
  db.vendas
    .find({ itens: { $elemMatch: { quantidade: { $gte: 3 } } } }, { _id: 0, data_venda: 1, "itens.nome": 1, "itens.quantidade": 1 })
    .toArray(),
);

passo("find por intervalo de datas: vendas de outubro de 2026 (horário de Brasília)");
printjson(
  db.vendas
    .find(
      { data_venda: { $gte: new Date("2026-10-01T00:00:00-03:00"), $lt: new Date("2026-11-01T00:00:00-03:00") } },
      { _id: 0, data_venda: 1, "atendente.nome": 1, total_centavos: 1 },
    )
    .toArray(),
);

passo("find por campo ausente ($exists): vendas sem mesa (balcão e delivery)");
print(db.vendas.countDocuments({ mesa: { $exists: false } }));

passo("sort e limit: as 3 vendas de maior valor");
printjson(db.vendas.find({}, { _id: 0, data_venda: 1, total_centavos: 1 }).sort({ total_centavos: -1 }).limit(3).toArray());

passo("countDocuments: vendas canceladas");
print(db.vendas.countDocuments({ status: "CANCELADA" }));

passo("findOne por _id e resolução da referência: insumos da ficha técnica do X-Salada");
const xSalada = db.produtos.findOne({ _id: xSaladaId });
printjson(
  db.insumos
    .find({ _id: { $in: xSalada.ficha_tecnica.map((f) => f.insumo_id) } }, { _id: 0, nome: 1, unidade: 1 })
    .toArray(),
);

// ============================================================ update
titulo("UPDATE (atualização)");

passo("updateOne com $set: novo preço do X-Salada (R$ 26,00)");
printjson(db.produtos.updateOne({ _id: xSaladaId }, { $set: { preco_centavos: 2600 } }));

passo("updateOne com $push: acrescenta uma opção ao array do X-Salada");
db.produtos.updateOne({ _id: xSaladaId }, { $push: { opcoes: { nome: "Ovo", preco_adicional_centavos: 250 } } });
printjson(db.produtos.findOne({ _id: xSaladaId }, { _id: 0, preco_centavos: 1, opcoes: 1 }));

passo("updateOne com $pull: remove a opção 'Sem tomate'");
db.produtos.updateOne({ _id: xSaladaId }, { $pull: { opcoes: { nome: "Sem tomate" } } });
printjson(db.produtos.findOne({ _id: xSaladaId }, { _id: 0, opcoes: 1 }));

passo("updateOne com $inc em campo aninhado: entrada de 5 kg de batata no estoque");
db.insumos.updateOne({ _id: batataId }, { $inc: { "estoque.quantidade": 5 }, $set: { "estoque.atualizado_em": new Date() } });
printjson(db.insumos.findOne({ _id: batataId }, { _id: 0, nome: 1, estoque: 1 }));

passo("updateOne com o operador posicional $: muda a quantidade da batata na venda e soma R$ 15,00 ao total");
db.vendas.updateOne(
  { _id: venda.insertedId, "itens.produto_id": batataFritaId },
  { $set: { "itens.$.quantidade": 2 }, $inc: { total_centavos: 1500 } },
);
printjson(db.vendas.findOne({ _id: venda.insertedId }, { _id: 0, "itens.nome": 1, "itens.quantidade": 1, total_centavos: 1 }));

passo("updateOne com $set de um campo novo: a venda é paga e ganha forma_pagamento (que antes não existia)");
db.vendas.updateOne({ _id: venda.insertedId }, { $set: { status: "PAGA", forma_pagamento: "PIX" } });
printjson(db.vendas.findOne({ _id: venda.insertedId }, { _id: 0, status: 1, forma_pagamento: 1, total_centavos: 1 }));

passo("updateMany: estoque mínimo de 2 kg para os dois insumos de demonstração");
printjson(db.insumos.updateMany({ _id: { $in: [alfaceId, batataId] } }, { $set: { "estoque.quantidade_minima": 2 } }));

passo("updateOne com $unset: remove a descrição do X-Salada");
db.produtos.updateOne({ _id: xSaladaId }, { $unset: { descricao: "" } });
printjson(db.produtos.findOne({ _id: xSaladaId }, { _id: 0, nome: 1, descricao: 1 }));

passo("replaceOne: substitui o documento inteiro do usuário (o _id continua o mesmo)");
db.usuarios.replaceOne(
  { _id: usuario.insertedId },
  { nome: "Gabriela Nunes Silva", email: "gabriela@restaurante.com", perfil: "Gerente", ativo: false, criado_em: new Date() },
);
printjson(db.usuarios.findOne({ _id: usuario.insertedId }));

// ============================================================ delete
titulo("DELETE (exclusão)");

passo("deleteOne: exclui a venda de demonstração");
printjson(db.vendas.deleteOne({ _id: venda.insertedId }));

passo("deleteMany: exclui os dois produtos de demonstração");
printjson(db.produtos.deleteMany({ _id: { $in: [xSaladaId, batataFritaId] } }));

passo("deleteMany: exclui os dois insumos de demonstração");
printjson(db.insumos.deleteMany({ _id: { $in: [alfaceId, batataId] } }));

passo("deleteOne: exclui o usuário de demonstração");
printjson(db.usuarios.deleteOne({ _id: usuario.insertedId }));

passo("Conferência: as contagens voltaram às do início");
for (const c of COLECOES) print(`${c}: ${db.getCollection(c).countDocuments()}`);
```
