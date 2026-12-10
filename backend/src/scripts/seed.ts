// Popula o banco com os dados de teste da Unidade I (01_schema_dados.sql).
// Os dados abaixo usam nomes no lugar de ids; o script troca os nomes pelos
// ObjectId gerados na inserção. Rode antes: npm run migrate.
import type { Db, ObjectId } from "mongodb";
import { conectar, desconectar } from "../utils/db.js";
import type {
  FormaPagamento,
  Insumo,
  ItemVenda,
  Produto,
  StatusVenda,
  TipoAtendimento,
  Unidade,
  Usuario,
  Venda,
} from "../types/documentos.js";
import { calcularTotalCentavos } from "../services/vendas.service.js";

// ---------------------------------------------------------------- dados

const usuarios: [nome: string, email: string, perfil: string][] = [
  ["Ana Souza", "ana@restaurante.com", "Administrador"],
  ["Bruno Lima", "bruno@restaurante.com", "Gerente"],
  ["Carla Mendes", "carla@restaurante.com", "Caixa"],
  ["Diego Alves", "diego@restaurante.com", "Garçom"],
  ["Elisa Rocha", "elisa@restaurante.com", "Garçom"],
  ["Fábio Costa", "fabio@restaurante.com", "Cozinha"],
];

// nome, unidade, custo (centavos), estoque, estoque mínimo
const insumos: [string, Unidade, number, number, number][] = [
  ["Pão de hambúrguer", "UN", 120, 40, 20],
  ["Hambúrguer 150 g", "UN", 500, 35, 20],
  ["Queijo muçarela", "KG", 4200, 6, 3],
  ["Bacon", "KG", 5500, 1.2, 2],
  ["Massa de pizza", "UN", 400, 15, 10],
  ["Molho de tomate", "L", 1200, 4, 2],
  ["Calabresa", "KG", 3800, 0.9, 1.5],
  ["Peito de frango", "KG", 2800, 8, 4],
  ["Arroz", "KG", 600, 10, 5],
  ["Feijão preto", "KG", 900, 3, 3],
  ["Refrigerante lata", "UN", 320, 48, 24],
  ["Laranja", "KG", 500, 12, 5],
  ["Leite condensado", "UN", 650, 2, 4],
  ["Ovo", "UN", 80, 60, 24],
  ["Chocolate meio amargo", "KG", 4500, 1.5, 0.5],
  ["Água mineral 500 ml", "UN", 150, 30, 12],
];

interface ProdutoSeed {
  nome: string;
  descricao: string;
  categoria: string;
  preco_centavos: number;
  opcoes?: [nome: string, preco_adicional_centavos: number][];
  ficha: [insumo: string, quantidade: number][];
}

const produtos: ProdutoSeed[] = [
  {
    nome: "X-Burger",
    descricao: "Pão, hambúrguer 150 g e queijo",
    categoria: "Lanches",
    preco_centavos: 2200,
    opcoes: [["Bacon extra", 400], ["Queijo extra", 300]],
    ficha: [["Pão de hambúrguer", 1], ["Hambúrguer 150 g", 1], ["Queijo muçarela", 0.03]],
  },
  {
    nome: "X-Bacon",
    descricao: "Pão, hambúrguer 150 g, queijo e bacon",
    categoria: "Lanches",
    preco_centavos: 2700,
    opcoes: [["Queijo extra", 300], ["Ovo", 250]],
    ficha: [
      ["Pão de hambúrguer", 1],
      ["Hambúrguer 150 g", 1],
      ["Queijo muçarela", 0.03],
      ["Bacon", 0.04],
    ],
  },
  {
    nome: "Pizza Margherita",
    descricao: "Molho de tomate e muçarela",
    categoria: "Pizzas",
    preco_centavos: 4800,
    opcoes: [["Borda recheada", 800]],
    ficha: [["Massa de pizza", 1], ["Molho de tomate", 0.15], ["Queijo muçarela", 0.2]],
  },
  {
    nome: "Pizza Calabresa",
    descricao: "Molho, muçarela e calabresa",
    categoria: "Pizzas",
    preco_centavos: 5200,
    opcoes: [["Borda recheada", 800], ["Cebola extra", 0]],
    ficha: [
      ["Massa de pizza", 1],
      ["Molho de tomate", 0.15],
      ["Queijo muçarela", 0.15],
      ["Calabresa", 0.15],
    ],
  },
  {
    nome: "Frango Grelhado",
    descricao: "Peito de frango grelhado com arroz",
    categoria: "Pratos Executivos",
    preco_centavos: 3200,
    opcoes: [["Trocar arroz por fritas", 500]],
    ficha: [["Peito de frango", 0.2], ["Arroz", 0.15]],
  },
  {
    nome: "Feijoada Individual",
    descricao: "Feijoada com arroz",
    categoria: "Pratos Executivos",
    preco_centavos: 3800,
    ficha: [["Feijão preto", 0.15], ["Arroz", 0.15], ["Bacon", 0.05], ["Calabresa", 0.08]],
  },
  {
    nome: "Refrigerante Lata",
    descricao: "Lata 350 ml",
    categoria: "Bebidas",
    preco_centavos: 650,
    ficha: [["Refrigerante lata", 1]],
  },
  {
    nome: "Suco de Laranja",
    descricao: "Suco natural 400 ml",
    categoria: "Bebidas",
    preco_centavos: 900,
    opcoes: [["Sem açúcar", 0]],
    ficha: [["Laranja", 0.6]],
  },
  {
    nome: "Pudim",
    descricao: "Pudim de leite condensado",
    categoria: "Sobremesas",
    preco_centavos: 1200,
    ficha: [["Leite condensado", 0.25], ["Ovo", 1]],
  },
  {
    nome: "Petit Gâteau",
    descricao: "Bolo de chocolate com recheio cremoso",
    categoria: "Sobremesas",
    preco_centavos: 1800,
    ficha: [["Chocolate meio amargo", 0.08], ["Ovo", 1]],
  },
  {
    nome: "Água Mineral",
    descricao: "Garrafa 500 ml",
    categoria: "Bebidas",
    preco_centavos: 400,
    ficha: [["Água mineral 500 ml", 1]],
  },
];

interface VendaSeed {
  atendente: string; // e-mail do usuário
  data: string; // horário de Brasília
  tipo_atendimento: TipoAtendimento;
  mesa?: number;
  status: StatusVenda;
  forma_pagamento?: FormaPagamento;
  itens: [produto: string, quantidade: number, opcoes?: string[]][];
}

// Os preços dos itens não aparecem aqui: vêm do produto, como na regra da API.
const vendas: VendaSeed[] = [
  {
    atendente: "diego@restaurante.com", data: "2026-09-05T12:10",
    tipo_atendimento: "MESA", mesa: 3, status: "PAGA", forma_pagamento: "PIX",
    itens: [["X-Burger", 2, ["Bacon extra"]], ["Refrigerante Lata", 2]],
  },
  {
    atendente: "elisa@restaurante.com", data: "2026-09-05T19:40",
    tipo_atendimento: "MESA", mesa: 7, status: "PAGA", forma_pagamento: "CREDITO",
    itens: [["Pizza Calabresa", 1, ["Borda recheada"]], ["Refrigerante Lata", 3]],
  },
  {
    atendente: "carla@restaurante.com", data: "2026-09-18T13:00",
    tipo_atendimento: "BALCAO", status: "PAGA", forma_pagamento: "DEBITO",
    itens: [["Frango Grelhado", 1], ["Suco de Laranja", 1]],
  },
  {
    atendente: "diego@restaurante.com", data: "2026-10-02T12:30",
    tipo_atendimento: "MESA", mesa: 2, status: "PAGA", forma_pagamento: "DINHEIRO",
    itens: [["Feijoada Individual", 2], ["Pudim", 2]],
  },
  {
    atendente: "elisa@restaurante.com", data: "2026-10-10T20:15",
    tipo_atendimento: "MESA", mesa: 4, status: "PAGA", forma_pagamento: "PIX",
    itens: [["Pizza Margherita", 2], ["Refrigerante Lata", 4]],
  },
  {
    atendente: "carla@restaurante.com", data: "2026-10-21T12:05",
    tipo_atendimento: "DELIVERY", status: "PAGA", forma_pagamento: "CREDITO",
    itens: [["X-Bacon", 3, ["Ovo"]], ["Suco de Laranja", 2]],
  },
  {
    atendente: "diego@restaurante.com", data: "2026-11-03T19:00",
    tipo_atendimento: "MESA", mesa: 5, status: "PAGA", forma_pagamento: "PIX",
    itens: [["Pizza Calabresa", 1], ["Pudim", 1], ["Refrigerante Lata", 2]],
  },
  {
    atendente: "elisa@restaurante.com", data: "2026-11-08T12:40",
    tipo_atendimento: "MESA", mesa: 1, status: "CANCELADA",
    itens: [["X-Burger", 1]],
  },
  {
    atendente: "carla@restaurante.com", data: "2026-11-12T13:10",
    tipo_atendimento: "BALCAO", status: "PAGA", forma_pagamento: "DINHEIRO",
    itens: [["Frango Grelhado", 1, ["Trocar arroz por fritas"]], ["Refrigerante Lata", 1]],
  },
  {
    atendente: "diego@restaurante.com", data: "2026-11-13T12:20",
    tipo_atendimento: "MESA", mesa: 6, status: "ENTREGUE",
    itens: [["Feijoada Individual", 1], ["Suco de Laranja", 1]],
  },
];

// ---------------------------------------------------------------- script

const COLECOES = ["usuarios", "produtos", "insumos", "vendas"] as const;

function buscar<T>(mapa: Map<string, T>, chave: string, descricao: string): T {
  const valor = mapa.get(chave);
  if (valor === undefined) throw new Error(`${descricao} não encontrado no seed: ${chave}`);
  return valor;
}

async function garantirMigration(db: Db): Promise<void> {
  const existentes = new Set((await db.listCollections().toArray()).map((c) => c.name));
  const faltando = COLECOES.filter((c) => !existentes.has(c));
  if (faltando.length > 0) {
    throw new Error(`Collections ausentes (${faltando.join(", ")}). Rode antes: npm run migrate`);
  }
}

async function semear(db: Db): Promise<void> {
  await garantirMigration(db);
  for (const nome of COLECOES) await db.collection(nome).deleteMany({});

  const agora = new Date();

  // usuários
  const docsUsuarios: Usuario[] = usuarios.map(([nome, email, perfil]) => ({
    nome, email, perfil, ativo: true, criado_em: agora,
  }));
  const resUsuarios = await db.collection<Usuario>("usuarios").insertMany(docsUsuarios);
  const usuarioPorEmail = new Map(
    docsUsuarios.map((u, i) => [u.email, { usuario_id: resUsuarios.insertedIds[i]!, nome: u.nome }]),
  );

  // insumos, com o estoque embutido
  const docsInsumos: Insumo[] = insumos.map(([nome, unidade, custo, quantidade, minima]) => ({
    nome,
    unidade,
    custo_unitario_centavos: custo,
    estoque: { quantidade, quantidade_minima: minima, atualizado_em: agora },
  }));
  const resInsumos = await db.collection<Insumo>("insumos").insertMany(docsInsumos);
  const insumoPorNome = new Map<string, ObjectId>(
    docsInsumos.map((ins, i) => [ins.nome, resInsumos.insertedIds[i]!]),
  );

  // produtos, com opções e ficha técnica embutidas
  const docsProdutos: Produto[] = produtos.map((p) => ({
    nome: p.nome,
    descricao: p.descricao,
    categoria: p.categoria,
    preco_centavos: p.preco_centavos,
    ativo: true,
    opcoes: (p.opcoes ?? []).map(([nome, preco_adicional_centavos]) => ({ nome, preco_adicional_centavos })),
    ficha_tecnica: p.ficha.map(([insumo, quantidade]) => ({
      insumo_id: buscar(insumoPorNome, insumo, "Insumo"),
      quantidade,
    })),
  }));
  const resProdutos = await db.collection<Produto>("produtos").insertMany(docsProdutos);
  const produtoPorNome = new Map(
    docsProdutos.map((p, i) => [p.nome, { ...p, _id: resProdutos.insertedIds[i]! }]),
  );

  // vendas: preços copiados do produto e total calculado
  const docsVendas: Venda[] = vendas.map((v) => {
    const itens: ItemVenda[] = v.itens.map(([nomeProduto, quantidade, nomesOpcoes = []]) => {
      const produto = buscar(produtoPorNome, nomeProduto, "Produto");
      const opcoesDoProduto = new Map(produto.opcoes.map((o) => [o.nome, o]));
      return {
        produto_id: produto._id,
        nome: produto.nome,
        quantidade,
        preco_centavos: produto.preco_centavos,
        opcoes: nomesOpcoes.map((nome) => buscar(opcoesDoProduto, nome, `Opção de ${nomeProduto}`)),
      };
    });

    // Campos opcionais só entram quando existem: no SQL eles ficavam NULL.
    return {
      atendente: buscar(usuarioPorEmail, v.atendente, "Usuário"),
      data_venda: new Date(`${v.data}:00-03:00`),
      tipo_atendimento: v.tipo_atendimento,
      ...(v.mesa !== undefined && { mesa: v.mesa }),
      status: v.status,
      ...(v.forma_pagamento !== undefined && { forma_pagamento: v.forma_pagamento }),
      itens,
      total_centavos: calcularTotalCentavos(itens),
    };
  });
  await db.collection<Venda>("vendas").insertMany(docsVendas);

  for (const nome of COLECOES) {
    console.log(`${nome}: ${await db.collection(nome).countDocuments()} documentos`);
  }
}

try {
  await semear(await conectar());
  console.log("Seed concluído.");
} catch (erro) {
  console.error("Falha no seed:", erro instanceof Error ? erro.message : erro);
  process.exitCode = 1;
} finally {
  await desconectar();
}
