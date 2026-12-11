import { Decimal } from "decimal.js";
import { ObjectId } from "mongodb";

const SUFIXO = "_centavos";

export const CAMPOS_DINHEIRO = ["preco", "preco_adicional", "custo_unitario", "total"] as const;

// Até 9 dígitos inteiros e 2 casas decimais: cabe com folga num inteiro seguro.
export const FORMATO_DINHEIRO = /^\d{1,9}(\.\d{1,2})?$/;

export function paraCentavos(valor: string): number {
  return new Decimal(valor).times(100).toNumber();
}

export function deCentavos(centavos: number): string {
  return new Decimal(centavos).dividedBy(100).toFixed(2);
}

export function documentoParaApi(valor: unknown): unknown {
  if (valor instanceof ObjectId) return valor.toHexString();
  if (valor instanceof Date) return valor.toISOString();
  if (Array.isArray(valor)) return valor.map(documentoParaApi);
  if (valor !== null && typeof valor === "object") {
    return Object.fromEntries(
      Object.entries(valor).map(([chave, v]) =>
        chave.endsWith(SUFIXO) && typeof v === "number"
          ? [chave.slice(0, -SUFIXO.length), deCentavos(v)]
          : [chave, documentoParaApi(v)],
      ),
    );
  }
  return valor;
}
