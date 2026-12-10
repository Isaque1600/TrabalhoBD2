import { MongoClient, type Db } from "mongodb";
import { variavelObrigatoria } from "./env.js";

// O nome do banco vem do caminho da URI (ex.: .../restaurante_db).
const cliente = new MongoClient(variavelObrigatoria("MONGODB_URI"));

export async function conectar(): Promise<Db> {
  await cliente.connect();
  return cliente.db();
}

export async function desconectar(): Promise<void> {
  await cliente.close();
}
