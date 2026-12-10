import type { ItemVenda } from "./tipos.js";

// Total da venda em centavos: soma de quantidade × (preço do produto + adicionais das opções).
// Usado pelo seed e, no passo 5, pela API.
export function calcularTotalCentavos(itens: ItemVenda[]): number {
  return itens.reduce((total, item) => {
    const adicionais = item.opcoes.reduce((soma, opcao) => soma + opcao.preco_adicional_centavos, 0);
    return total + item.quantidade * (item.preco_centavos + adicionais);
  }, 0);
}
