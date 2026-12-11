import { MongoClient, type Db } from "mongodb";
import { variavelObrigatoria } from "./env.js";

const cliente = new MongoClient(variavelObrigatoria("MONGODB_URI"));

export const db: Db = cliente.db();

export async function conectar(): Promise<Db> {
  await cliente.connect();
  return db;
}

export async function desconectar(): Promise<void> {
  await cliente.close();
}
