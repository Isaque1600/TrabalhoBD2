import type { Document, ObjectId } from "mongodb";
import { produtosRepository } from "../repositories/produtos.repository.js";
import { vendasRepository } from "../repositories/vendas.repository.js";
import type { Documento } from "../schemas/comuns.js";
import { atualizarVenda, criarVenda, type ItemEntrada } from "../schemas/vendas.schema.js";
import type { ItemVenda, Opcao, UsuarioAtual } from "../types/documentos.js";
import { ErroHttp } from "../utils/erro-http.js";
import { CrudService } from "./crud.service.js";

export function calcularTotalCentavos(itens: ItemVenda[]): number {
  return itens.reduce((total, item) => {
    const adicionais = item.opcoes.reduce((soma, opcao) => soma + opcao.preco_adicional_centavos, 0);
    return total + item.quantidade * (item.preco_centavos + adicionais);
  }, 0);
}

async function montarItens(entrada: ItemEntrada[], anteriores: ItemVenda[]): Promise<ItemVenda[]> {
  const produtos = await produtosRepository.buscarPorIds(entrada.map((item) => item.produto_id));
  const produtoPorId = new Map(produtos.map((p) => [p._id.toHexString(), p]));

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

function validarRegras(venda: Documento): void {
  if (venda.tipo_atendimento === "MESA" && venda.mesa === undefined) {
    throw new ErroHttp(400, "mesa: obrigatória quando tipo_atendimento é MESA");
  }
  if (venda.status === "PAGA" && venda.forma_pagamento === undefined) {
    throw new ErroHttp(400, "forma_pagamento: obrigatória quando status é PAGA");
  }
}

export const STATUS_FINALIZADOS = ["ENTREGUE", "PAGA", "CANCELADA"];
const CAMPOS_EDITAVEIS_FINALIZADA = ["status", "forma_pagamento"];

function verificarFinalizada(dados: Documento, atual: Document, parcial: boolean): void {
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

class VendasService extends CrudService {
  protected override async montar(
    usuario: UsuarioAtual,
    dados: Documento,
    atual: Document | null,
    parcial: boolean,
  ): Promise<Documento> {
    if (atual) verificarFinalizada(dados, atual, parcial);
    const venda: Documento = { ...dados };

    if (dados.itens !== undefined) {
      const anteriores = (atual?.itens ?? []) as ItemVenda[];
      const itens = await montarItens(dados.itens as ItemEntrada[], anteriores);
      venda.itens = itens;
      venda.total_centavos = calcularTotalCentavos(itens);
    }

    if (!atual) {
      venda.atendente = { usuario_id: usuario._id, nome: usuario.nome } satisfies { usuario_id: ObjectId; nome: string };
      venda.data_venda ??= new Date();
    } else if (!parcial) {
      venda.atendente = atual.atendente;
      venda.data_venda ??= atual.data_venda;
    }

    validarRegras(parcial ? { ...atual, ...venda } : venda);
    return venda;
  }
}

export const vendasService = new VendasService({
  nome: "vendas",
  repositorio: vendasRepository,
  criar: criarVenda,
  atualizar: atualizarVenda,
  exclusaoExigePrivilegio: true,
});
