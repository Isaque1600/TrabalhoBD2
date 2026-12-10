// Regras de privilégio: Administrador e Gerente podem tudo; os demais perfis
// não definem nem alteram preços em produtos e insumos (ver services/crud.service.ts).
import { ObjectId, type Document } from "mongodb";

export const PERFIS_PRIVILEGIADOS = ["Administrador", "Gerente"];

export function ehPrivilegiado(perfil: string): boolean {
  return PERFIS_PRIVILEGIADOS.includes(perfil);
}

// Valores de dinheiro de um documento (formato do banco) com um caminho estável.
// Itens de array com "nome" usam o nome como chave, para comparar opções pelo nome:
//   preco_centavos, opcoes[Bacon extra].preco_adicional_centavos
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

// true se "novo" define algum preço que não existia em "atual" ou que tinha outro valor.
// Remover uma opção não conta como alterar preço.
export function alteraPrecos(novo: Document, atual: Document | null): boolean {
  const antes = atual ? valoresDeDinheiro(atual) : new Map<string, number>();
  for (const [caminho, valor] of valoresDeDinheiro(novo)) {
    if (antes.get(caminho) !== valor) return true;
  }
  return false;
}
