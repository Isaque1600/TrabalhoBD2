// Conversão da query string em filtro de igualdade do Mongo (GET /api/<collection>).
import type { z } from "zod";
import { CAMPOS_DINHEIRO } from "../utils/dinheiro.js";
import { ErroHttp } from "../utils/erro-http.js";
import { zDinheiro, zObjectId, type Documento } from "./comuns.js";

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
// Chaves com "$" são recusadas, para evitar injeção de operadores.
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
