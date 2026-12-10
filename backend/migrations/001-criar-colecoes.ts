import type { Db } from "mongodb";

// Sem $jsonSchema de propósito: os documentos continuam flexíveis.
// A migration só cria as collections e os índices únicos que evitam duplicidade.
const COLECOES = ["usuarios", "produtos", "insumos", "vendas"] as const;

const INDICES_UNICOS = [
  { colecao: "usuarios", campo: "email" },
  { colecao: "produtos", campo: "nome" },
  { colecao: "insumos", campo: "nome" },
] as const;

export async function up(db: Db): Promise<void> {
  for (const nome of COLECOES) {
    await db.createCollection(nome);
  }

  for (const { colecao, campo } of INDICES_UNICOS) {
    await db
      .collection(colecao)
      .createIndex({ [campo]: 1 }, { unique: true, name: `${campo}_unico` });
  }
}

export async function down(db: Db): Promise<void> {
  for (const nome of COLECOES) {
    await db.collection(nome).drop();
  }
}
