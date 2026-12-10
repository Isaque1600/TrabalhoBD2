import type { ObjectId } from "mongodb";

// Formato dos documentos no banco. Dinheiro sempre em centavos (inteiro).
// Perfil e categoria eram tabelas na Unidade I e viraram texto livre;
// os campos que tinham CHECK no SQL viraram uniões de literais.

export interface Usuario {
  _id?: ObjectId;
  nome: string;
  email: string;
  perfil: string;
  ativo: boolean;
  criado_em: Date;
}

export type Unidade = "UN" | "KG" | "G" | "L" | "ML";

export interface Estoque {
  quantidade: number;
  quantidade_minima: number;
  atualizado_em: Date;
}

export interface Insumo {
  _id?: ObjectId;
  nome: string;
  unidade: Unidade;
  custo_unitario_centavos: number;
  estoque: Estoque;
}

export interface Opcao {
  nome: string;
  preco_adicional_centavos: number;
}

export interface ItemFichaTecnica {
  insumo_id: ObjectId;
  quantidade: number;
}

export interface Produto {
  _id?: ObjectId;
  nome: string;
  descricao?: string;
  categoria: string;
  preco_centavos: number;
  ativo: boolean;
  opcoes: Opcao[];
  ficha_tecnica: ItemFichaTecnica[];
}

export type TipoAtendimento = "MESA" | "BALCAO" | "DELIVERY";
export type StatusVenda = "ABERTA" | "EM_PREPARO" | "ENTREGUE" | "PAGA" | "CANCELADA";
export type FormaPagamento = "DINHEIRO" | "DEBITO" | "CREDITO" | "PIX";

export interface ItemVenda {
  produto_id: ObjectId;
  nome: string; // cópia do nome do produto no momento da venda
  quantidade: number;
  preco_centavos: number;
  observacao?: string;
  opcoes: Opcao[];
}

export interface Venda {
  _id?: ObjectId;
  atendente: { usuario_id: ObjectId; nome: string };
  data_venda: Date;
  tipo_atendimento: TipoAtendimento;
  mesa?: number;
  status: StatusVenda;
  forma_pagamento?: FormaPagamento;
  itens: ItemVenda[];
  total_centavos: number;
}

// Usuário identificado pelo cabeçalho X-Usuario-Id (middlewares/identificacao.ts).
// Não é um documento do banco: é o que as camadas recebem sobre quem fez a requisição.
export interface UsuarioAtual {
  _id: ObjectId;
  nome: string;
  perfil: string;
  privilegiado: boolean;
}
