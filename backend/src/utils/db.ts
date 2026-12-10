import { MongoClient, type Db } from "mongodb";
import { variavelObrigatoria } from "./env.js";

// O nome do banco vem do caminho da URI (ex.: .../restaurante_db).
const cliente = new MongoClient(variavelObrigatoria("MONGODB_URI"));

// Instância única do banco, usada pelos repositories. Obter o Db não abre conexão:
// o server.ts e o seed chamam conectar() antes de usar, para falhar logo se o Mongo não responder.
export const db: Db = cliente.db();

export async function conectar(): Promise<Db> {
  await cliente.connect();
  return db;
}

export async function desconectar(): Promise<void> {
  await cliente.close();
}
