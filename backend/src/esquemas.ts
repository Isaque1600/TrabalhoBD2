// Validação e conversão (parsing) dos dados que chegam do front, com zod.
// Cada esquema recebe o formato da API ("22.00", ids em texto) e devolve o
// formato do banco (centavos, ObjectId). Campos desconhecidos são descartados.
import { ObjectId, type Db, type Document } from "mongodb";
import { z } from "zod";
import { CAMPOS_DINHEIRO, FORMATO_DINHEIRO, paraCentavos } from "./dinheiro.js";
import { ErroHttp } from "./erros.js";
import type { UsuarioAtual } from "./identificacao.js";

z.config(z.locales.pt());

export const COLECOES = ["usuarios", "produtos", "insumos", "vendas"] as const;
export type NomeColecao = (typeof COLECOES)[number];

export function ehColecao(nome: string): nome is NomeColecao {
  return (COLECOES as readonly string[]).includes(nome);
}

// ---------------------------------------------------------------- tipos base

export const texto = z.string().trim().min(1);

export const zObjectId = z
  .string()
  .regex(/^[0-9a-fA-F]{24}$/, "id inválido: esperava 24 caracteres hexadecimais")
  .transform((id) => new ObjectId(id));

export const zDinheiro = z
  .string()
  .regex(FORMATO_DINHEIRO, 'valor inválido: use reais com até 2 casas decimais, ex.: "22.00"')
  .transform(paraCentavos);

type CampoDinheiro = (typeof CAMPOS_DINHEIRO)[number];
type ComCentavos<T> = { [K in keyof T as K extends CampoDinheiro ? `${K}_centavos` : K]: T[K] };

// { preco: 2200 } → { preco_centavos: 2200 }; os demais campos passam iguais.
function comCentavos<T extends object>(objeto: T): ComCentavos<T> {
  return Object.fromEntries(
    Object.entries(objeto).map(([chave, valor]) => [
      (CAMPOS_DINHEIRO as readonly string[]).includes(chave) ? `${chave}_centavos` : chave,
      valor,
    ]),
  ) as ComCentavos<T>;
}

export const naoVazio = (objeto: object) => Object.keys(objeto).length > 0;
export const MSG_PATCH_VAZIO = "envie ao menos um campo para atualizar";

// ---------------------------------------------------------------- usuarios

const camposUsuario = {
  nome: texto,
  email: z.string().trim().toLowerCase().pipe(z.email()),
  perfil: texto,
  ativo: z.boolean(),
};

// ---------------------------------------------------------------- insumos

const estoque = z
  .object({
    quantidade: z.number().nonnegative(),
    quantidade_minima: z.number().nonnegative(),
  })
  .transform((e) => ({ ...e, atualizado_em: new Date() }));

const camposInsumo = {
  nome: texto,
  unidade: z.enum(["UN", "KG", "G", "L", "ML"]),
  custo_unitario: zDinheiro,
  estoque,
};

// ---------------------------------------------------------------- produtos

const opcao = z.object({ nome: texto, preco_adicional: zDinheiro }).transform(comCentavos);

const itemFichaTecnica = z.object({
  insumo_id: zObjectId,
  quantidade: z.number().positive(),
});

const camposProduto = {
  nome: texto,
  descricao: z.string().trim().optional(),
  categoria: texto,
  preco: zDinheiro.refine((centavos) => centavos > 0, "o preço deve ser maior que zero"),
  ativo: z.boolean(),
  opcoes: z
    .array(opcao)
    .refine((lista) => new Set(lista.map((o) => o.nome)).size === lista.length, "nomes de opções repetidos"),
  ficha_tecnica: z.array(itemFichaTecnica),
};

// ---------------------------------------------------------------- definições

type Documento = Record<string, unknown>;

export interface ContextoMontagem {
  db: Db;
  usuario: UsuarioAtual;
  dados: Documento; // entrada já validada pelo zod
  atual: Document | null; // documento no banco (null no POST)
  parcial: boolean; // true no PATCH
}

export interface Definicao {
  criar: z.ZodType<Documento>; // POST e PUT: documento completo
  atualizar: z.ZodType<Documento>; // PATCH: só os campos enviados
  aoCriar?: () => Documento; // campos gerados pelo servidor no POST
  preservarNoPut?: string[]; // campos do servidor mantidos quando o PUT substitui o documento
  escritaExigePrivilegio?: boolean; // POST, PUT, PATCH e DELETE só para Administrador e Gerente
  precoExigePrivilegio?: boolean; // definir ou alterar preços só para Administrador e Gerente
  exclusaoExigePrivilegio?: boolean; // DELETE só para Administrador e Gerente
  // Converte a entrada validada no documento a gravar, quando isso depende do banco
  // (vendas: preços dos produtos, itens anteriores). No PATCH devolve só os campos do $set.
  montar?: (contexto: ContextoMontagem) => Promise<Documento>;
}

// A definição de vendas fica em vendas.ts; o server.ts junta as quatro.
export const definicoesBasicas: Record<Exclude<NomeColecao, "vendas">, Definicao> = {
  usuarios: {
    criar: z.object({ ...camposUsuario, ativo: camposUsuario.ativo.default(true) }),
    atualizar: z.object(camposUsuario).partial().refine(naoVazio, MSG_PATCH_VAZIO),
    aoCriar: () => ({ criado_em: new Date() }),
    preservarNoPut: ["criado_em"],
    escritaExigePrivilegio: true,
  },
  insumos: {
    criar: z.object(camposInsumo).transform(comCentavos),
    atualizar: z.object(camposInsumo).partial().refine(naoVazio, MSG_PATCH_VAZIO).transform(comCentavos),
    precoExigePrivilegio: true,
  },
  produtos: {
    precoExigePrivilegio: true,
    criar: z
      .object({
        ...camposProduto,
        ativo: camposProduto.ativo.default(true),
        opcoes: camposProduto.opcoes.default([]),
        ficha_tecnica: camposProduto.ficha_tecnica.default([]),
      })
      .transform(comCentavos),
    atualizar: z.object(camposProduto).partial().refine(naoVazio, MSG_PATCH_VAZIO).transform(comCentavos),
  },
};

// ---------------------------------------------------------------- filtros

const NUMERO = /^-?\d+(\.\d+)?$/;

function converterFiltro<T>(esquema: z.ZodType<T>, valor: string, chave: string): T {
  const resultado = esquema.safeParse(valor);
  if (!resultado.success) {
    throw new ErroHttp(400, `filtro ${chave}: ${resultado.error.issues[0]?.message ?? "valor inválido"}`);
  }
  return resultado.data;
}

// Query string → filtro de igualdade do Mongo. Aceita campos aninhados com ponto
// (?estoque.quantidade=6, ?itens.produto_id=...). Conversões:
//   dinheiro (?preco=22.00)  → preco_centavos: 2200
//   ids (_id, *_id)          → ObjectId
//   "true" / "false"         → booleano
//   texto só com dígitos     → número
export function filtroDaQuery(query: Record<string, unknown>): Documento {
  const filtro: Documento = {};
  for (const [chave, valor] of Object.entries(query)) {
    if (chave.includes("$")) throw new ErroHttp(400, `filtro inválido: ${chave}`);
    if (typeof valor !== "string") throw new ErroHttp(400, `filtro ${chave}: informe um único valor`);

    const partes = chave.split(".");
    const ultimo = partes.at(-1) ?? "";

    if ((CAMPOS_DINHEIRO as readonly string[]).includes(ultimo)) {
      partes[partes.length - 1] = `${ultimo}_centavos`;
      filtro[partes.join(".")] = converterFiltro(zDinheiro, valor, chave);
    } else if (ultimo === "_id" || ultimo.endsWith("_id")) {
      filtro[chave] = converterFiltro(zObjectId, valor, chave);
    } else if (valor === "true" || valor === "false") {
      filtro[chave] = valor === "true";
    } else if (NUMERO.test(valor)) {
      filtro[chave] = Number(valor);
    } else {
      filtro[chave] = valor;
    }
  }
  return filtro;
}
