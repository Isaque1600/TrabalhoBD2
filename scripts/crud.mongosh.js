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
