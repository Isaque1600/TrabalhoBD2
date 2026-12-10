// Formato dos documentos como a API devolve (ver backend/src/tipos.ts):
// ids e datas em texto, dinheiro como string "22.00" (sem o sufixo _centavos).
// Os tipos são escritos de novo aqui, sem compartilhar código com o backend.

export type Dinheiro = string

export const PERFIS_PRIVILEGIADOS = ['Administrador', 'Gerente']

export interface Usuario {
  _id: string
  nome: string
  email: string
  perfil: string
  ativo: boolean
  criado_em: string
}

export const UNIDADES = ['UN', 'KG', 'G', 'L', 'ML'] as const
export type Unidade = (typeof UNIDADES)[number]

export interface Insumo {
  _id: string
  nome: string
  unidade: Unidade
  custo_unitario: Dinheiro
  estoque: {
    quantidade: number
    quantidade_minima: number
    atualizado_em: string
  }
}

export interface Opcao {
  nome: string
  preco_adicional: Dinheiro
}

export interface Produto {
  _id: string
  nome: string
  descricao?: string
  categoria: string
  preco: Dinheiro
  ativo: boolean
  opcoes: Opcao[]
  ficha_tecnica: { insumo_id: string; quantidade: number }[]
}

export const TIPOS_ATENDIMENTO = ['MESA', 'BALCAO', 'DELIVERY'] as const
export type TipoAtendimento = (typeof TIPOS_ATENDIMENTO)[number]

export const STATUS_VENDA = ['ABERTA', 'EM_PREPARO', 'ENTREGUE', 'PAGA', 'CANCELADA'] as const
export type StatusVenda = (typeof STATUS_VENDA)[number]

export const FORMAS_PAGAMENTO = ['DINHEIRO', 'DEBITO', 'CREDITO', 'PIX'] as const
export type FormaPagamento = (typeof FORMAS_PAGAMENTO)[number]

export interface ItemVenda {
  produto_id: string
  nome: string // cópia do nome do produto no momento da venda
  quantidade: number
  preco: Dinheiro
  observacao?: string
  opcoes: Opcao[]
}

export interface Venda {
  _id: string
  atendente: { usuario_id: string; nome: string }
  data_venda: string
  tipo_atendimento: TipoAtendimento
  mesa?: number
  status: StatusVenda
  forma_pagamento?: FormaPagamento
  itens: ItemVenda[]
  total: Dinheiro
}

export interface DocumentoPorColecao {
  usuarios: Usuario
  produtos: Produto
  insumos: Insumo
  vendas: Venda
}

export type Colecao = keyof DocumentoPorColecao
