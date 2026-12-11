import { ObjectId, type Document } from "mongodb";

export const PERFIS_PRIVILEGIADOS = ["Administrador", "Gerente"];

export function ehPrivilegiado(perfil: string): boolean {
  return PERFIS_PRIVILEGIADOS.includes(perfil);
}

function valoresDeDinheiro(valor: unknown, caminho = "", saida = new Map<string, number>()): Map<string, number> {
  if (Array.isArray(valor)) {
    valor.forEach((item: unknown, indice) => {
      const nome = item !== null && typeof item === "object" && "nome" in item ? item.nome : undefined;
      valoresDeDinheiro(item, `${caminho}[${typeof nome === "string" ? nome : indice}]`, saida);
    });
  } else if (valor !== null && typeof valor === "object" && !(valor instanceof ObjectId) && !(valor instanceof Date)) {
    for (const [chave, v] of Object.entries(valor)) {
      const caminhoFilho = caminho ? `${caminho}.${chave}` : chave;
      if (chave.endsWith("_centavos") && typeof v === "number") saida.set(caminhoFilho, v);
      else valoresDeDinheiro(v, caminhoFilho, saida);
    }
  }
  return saida;
}

export function alteraPrecos(novo: Document, atual: Document | null): boolean {
  const antes = atual ? valoresDeDinheiro(atual) : new Map<string, number>();
  for (const [caminho, valor] of valoresDeDinheiro(novo)) {
    if (antes.get(caminho) !== valor) return true;
  }
  return false;
}
