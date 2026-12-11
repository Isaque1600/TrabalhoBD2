import type { Collection, Document, ObjectId, WithId } from "mongodb";
import { db } from "../utils/db.js";

export class BaseRepository<T extends Document = Document> {
  constructor(readonly nome: string) {}

  protected get colecao(): Collection<Document> {
    return db.collection(this.nome);
  }

  async listar(filtro: Document): Promise<WithId<T>[]> {
    return (await this.colecao.find(filtro).sort({ _id: 1 }).toArray()) as WithId<T>[];
  }

  async buscarPorId(id: ObjectId): Promise<WithId<T> | null> {
    return (await this.colecao.findOne({ _id: id })) as WithId<T> | null;
  }

  async inserir(documento: Document): Promise<Document> {
    await this.colecao.insertOne(documento);
    return documento;
  }

  async substituir(id: ObjectId, documento: Document): Promise<WithId<T> | null> {
    return (await this.colecao.findOneAndReplace({ _id: id }, documento, { returnDocument: "after" })) as WithId<T> | null;
  }

  async atualizarCampos(id: ObjectId, campos: Document): Promise<WithId<T> | null> {
    return (await this.colecao.findOneAndUpdate({ _id: id }, { $set: campos }, { returnDocument: "after" })) as WithId<T> | null;
  }

  async excluir(id: ObjectId): Promise<boolean> {
    const { deletedCount } = await this.colecao.deleteOne({ _id: id });
    return deletedCount > 0;
  }
}

export type Repositorio = Pick<
  BaseRepository,
  "nome" | "listar" | "buscarPorId" | "inserir" | "substituir" | "atualizarCampos" | "excluir"
>;
