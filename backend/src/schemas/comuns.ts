import { ObjectId } from "mongodb";
import { z } from "zod";
import { CAMPOS_DINHEIRO, FORMATO_DINHEIRO, paraCentavos } from "../utils/dinheiro.js";

z.config(z.locales.pt());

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

export function comCentavos<T extends object>(objeto: T): ComCentavos<T> {
  return Object.fromEntries(
    Object.entries(objeto).map(([chave, valor]) => [
      (CAMPOS_DINHEIRO as readonly string[]).includes(chave) ? `${chave}_centavos` : chave,
      valor,
    ]),
  ) as ComCentavos<T>;
}

export const naoVazio = (objeto: object) => Object.keys(objeto).length > 0;
export const MSG_PATCH_VAZIO = "envie ao menos um campo para atualizar";
