// Regra de negócio das vendas: o cliente envia só os produtos, as quantidades
// e os nomes das opções; a API busca nome e preços no banco e calcula o total.
// Preços enviados pelo cliente são ignorados, qualquer que seja o perfil.
// Venda finalizada (ENTREGUE, PAGA ou CANCELADA) só muda status e forma de pagamento.
import type { Db, Document, ObjectId } from "mongodb";
import { z } from "zod";
import { ErroHttp } from "./erros.js";
import {
  MSG_PATCH_VAZIO,
  naoVazio,
  texto,
  zObjectId,
  type ContextoMontagem,
  type Definicao,
} from "./esquemas.js";
import type { ItemVenda, Opcao, Produto } from "./tipos.js";

// Total da venda em centavos: soma de quantidade × (preço do produto + adicionais das opções).
export function calcularTotalCentavos(itens: ItemVenda[]): number {
  return itens.reduce((total, item) => {
    const adicionais = item.opcoes.reduce((soma, opcao) => soma + opcao.preco_adicional_centavos, 0);
    return total + item.quantidade * (item.preco_centavos + adicionais);
  }, 0);
}

// ---------------------------------------------------------------- entrada

const itemEntrada = z.object({
  produto_id: zObjectId,
  quantidade: z.number().int().positive(),
  // Só os nomes das opções ("Bacon extra"); o preço vem do banco. Um "preco" no
  // item não faz parte do esquema e é descartado pelo zod.
  opcoes: z
    .array(texto)
    .default([])
    .refine((lista) => new Set(lista).size === lista.length, "opção repetida no item"),
  observacao: texto.optional(),
});

type ItemEntrada = z.infer<typeof itemEntrada>;

const camposVenda = {
  data_venda: z.iso.datetime({ offset: true }).transform((data) => new Date(data)),
  tipo_atendimento: z.enum(["MESA", "BALCAO", "DELIVERY"]),
  mesa: z.number().int().positive(),
  status: z.enum(["ABERTA", "EM_PREPARO", "ENTREGUE", "PAGA", "CANCELADA"]),
  forma_pagamento: z.enum(["DINHEIRO", "DEBITO", "CREDITO", "PIX"]),
  itens: z.array(itemEntrada).min(1, "a venda precisa de ao menos um item"),
};

// ---------------------------------------------------------------- montagem

// Monta os itens com nome e preços. Um item com o mesmo produto de antes mantém
// o preço e o nome registrados (mudar quantidade ou observação não muda o preço);
// um produto novo na venda pega o preço atual. O mesmo vale para cada opção.
// Os preços vêm sempre do banco: os do produto ou os já registrados na venda.
async function montarItens(db: Db, entrada: ItemEntrada[], anteriores: ItemVenda[]): Promise<ItemVenda[]> {
  const ids = entrada.map((item) => item.produto_id);
  const produtos = await db.collection<Produto>("produtos").find({ _id: { $in: ids } }).toArray();
  const produtoPorId = new Map(produtos.map((p) => [p._id.toHexString(), p]));

  // Itens anteriores de cada produto, consumidos na ordem (o mesmo produto pode aparecer mais de uma vez).
  const anterioresPorProduto = new Map<string, ItemVenda[]>();
  for (const item of anteriores) {
    const chave = item.produto_id.toHexString();
    anterioresPorProduto.set(chave, [...(anterioresPorProduto.get(chave) ?? []), item]);
  }

  return entrada.map((item, i): ItemVenda => {
    const chave = item.produto_id.toHexString();
    const produto = produtoPorId.get(chave);
    const anterior = anterioresPorProduto.get(chave)?.shift();

    if (!anterior) {
      if (!produto) throw new ErroHttp(400, `itens.${i}.produto_id: produto ${chave} não encontrado`);
      if (!produto.ativo) throw new ErroHttp(400, `itens.${i}.produto_id: o produto ${produto.nome} está inativo`);
    }

    const opcoes = item.opcoes.map((nome): Opcao => {
      const registrada = anterior?.opcoes.find((o) => o.nome === nome);
      const doProduto = produto?.opcoes.find((o) => o.nome === nome);
      if (!registrada && !doProduto) {
        const nomeProduto = produto?.nome ?? anterior?.nome ?? chave;
        throw new ErroHttp(400, `itens.${i}.opcoes: "${nome}" não é uma opção de ${nomeProduto}`);
      }
      return { nome, preco_adicional_centavos: (registrada ?? doProduto)!.preco_adicional_centavos };
    });

    return {
      produto_id: item.produto_id,
      nome: anterior?.nome ?? produto!.nome,
      quantidade: item.quantidade,
      preco_centavos: anterior?.preco_centavos ?? produto!.preco_centavos,
      ...(item.observacao !== undefined && { observacao: item.observacao }),
      opcoes,
    };
  });
}

// Regras que vinham dos CHECKs do SQL da Unidade I. No PATCH, valem para o documento resultante.
function validarRegras(venda: Record<string, unknown>): void {
  if (venda.tipo_atendimento === "MESA" && venda.mesa === undefined) {
    throw new ErroHttp(400, "mesa: obrigatória quando tipo_atendimento é MESA");
  }
  if (venda.status === "PAGA" && venda.forma_pagamento === undefined) {
    throw new ErroHttp(400, "forma_pagamento: obrigatória quando status é PAGA");
  }
}

// Venda finalizada: os itens e o atendimento ficam travados. Só um PATCH de status
// e forma de pagamento é aceito, e o status não volta para ABERTA ou EM_PREPARO
// (ex.: um delivery ENTREGUE ainda pode virar PAGA).
export const STATUS_FINALIZADOS = ["ENTREGUE", "PAGA", "CANCELADA"];
const CAMPOS_EDITAVEIS_FINALIZADA = ["status", "forma_pagamento"];

function verificarFinalizada(dados: Record<string, unknown>, atual: Document, parcial: boolean): void {
  if (!STATUS_FINALIZADOS.includes(atual.status)) return;
  const prefixo = `venda finalizada (${atual.status})`;
  if (!parcial) {
    throw new ErroHttp(400, `${prefixo}: não pode ser substituída; use PATCH com status ou forma_pagamento`);
  }
  const travados = Object.keys(dados).filter((campo) => !CAMPOS_EDITAVEIS_FINALIZADA.includes(campo));
  if (travados.length > 0) {
    throw new ErroHttp(400, `${prefixo}: só status e forma_pagamento podem mudar (recebido: ${travados.join(", ")})`);
  }
  if (typeof dados.status === "string" && !STATUS_FINALIZADOS.includes(dados.status)) {
    throw new ErroHttp(400, `${prefixo}: o status não pode voltar para ${dados.status}`);
  }
}

async function montar({ db, usuario, dados, atual, parcial }: ContextoMontagem): Promise<Record<string, unknown>> {
  if (atual) verificarFinalizada(dados, atual, parcial);
  const venda: Record<string, unknown> = { ...dados };

  if (dados.itens !== undefined) {
    const anteriores = (atual?.itens ?? []) as ItemVenda[];
    const itens = await montarItens(db, dados.itens as ItemEntrada[], anteriores);
    venda.itens = itens;
    venda.total_centavos = calcularTotalCentavos(itens);
  }

  if (!atual) {
    // POST: o atendente é quem está registrando a venda.
    venda.atendente = { usuario_id: usuario._id, nome: usuario.nome } satisfies { usuario_id: ObjectId; nome: string };
    venda.data_venda ??= new Date();
  } else if (!parcial) {
    // PUT: atendente e data (se não enviada) continuam os da venda original.
    venda.atendente = atual.atendente;
    venda.data_venda ??= atual.data_venda;
  }

  validarRegras(parcial ? { ...atual, ...venda } : venda);
  return venda;
}

// ---------------------------------------------------------------- definição

export const definicaoVendas: Definicao = {
  criar: z.object({
    ...camposVenda,
    data_venda: camposVenda.data_venda.optional(),
    mesa: camposVenda.mesa.optional(),
    status: camposVenda.status.default("ABERTA"),
    forma_pagamento: camposVenda.forma_pagamento.optional(),
  }),
  atualizar: z.object(camposVenda).partial().refine(naoVazio, MSG_PATCH_VAZIO),
  montar,
  exclusaoExigePrivilegio: true,
};
