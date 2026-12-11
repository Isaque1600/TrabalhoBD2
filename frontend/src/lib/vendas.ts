import type { FormaPagamento, StatusVenda, TipoAtendimento, Venda } from '@/types'

export const ROTULO_ATENDIMENTO: Record<TipoAtendimento, string> = {
  MESA: 'Mesa',
  BALCAO: 'Balcão',
  DELIVERY: 'Delivery',
}

export const ROTULO_STATUS: Record<StatusVenda, string> = {
  ABERTA: 'Aberta',
  EM_PREPARO: 'Em preparo',
  ENTREGUE: 'Entregue',
  PAGA: 'Paga',
  CANCELADA: 'Cancelada',
}

export const ROTULO_PAGAMENTO: Record<FormaPagamento, string> = {
  DINHEIRO: 'Dinheiro',
  DEBITO: 'Débito',
  CREDITO: 'Crédito',
  PIX: 'Pix',
}

export function descreverAtendimento(venda: Venda): string {
  const rotulo = ROTULO_ATENDIMENTO[venda.tipo_atendimento]
  return venda.tipo_atendimento === 'MESA' && venda.mesa !== undefined ? `${rotulo} ${venda.mesa}` : rotulo
}

export function descreverItem(item: Venda['itens'][number]): string {
  const opcoes = item.opcoes.map((o) => o.nome).join(', ')
  return `${item.quantidade}× ${item.nome}${opcoes ? ` (${opcoes})` : ''}`
}

export const STATUS_FINALIZADOS = ['ENTREGUE', 'PAGA', 'CANCELADA'] as const satisfies readonly StatusVenda[]

export function estaFinalizada(venda: Venda): boolean {
  return (STATUS_FINALIZADOS as readonly StatusVenda[]).includes(venda.status)
}
