// Peças de validação (zod) usadas pelos esquemas de todas as collections.
// Cada esquema recebe o formato da API ("22.00", ids em texto) e devolve o
// formato do banco (centavos, ObjectId). Campos desconhecidos são descartados.
import { ObjectId } from "mongodb";
import { z } from "zod";
import { CAMPOS_DINHEIRO, FORMATO_DINHEIRO, paraCentavos } from "../utils/dinheiro.js";

z.config(z.locales.pt());

// Entrada já validada, no formato do banco.
export type Documento = Record<string, unknown>;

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
export function comCentavos<T extends object>(objeto: T): ComCentavos<T> {
  return Object.fromEntries(
    Object.entries(objeto).map(([chave, valor]) => [
      (CAMPOS_DINHEIRO as readonly string[]).includes(chave) ? `${chave}_centavos` : chave,
      valor,
    ]),
  ) as ComCentavos<T>;
}

// PATCH com corpo vazio dá 400.
export const naoVazio = (objeto: object) => Object.keys(objeto).length > 0;
export const MSG_PATCH_VAZIO = "envie ao menos um campo para atualizar";
