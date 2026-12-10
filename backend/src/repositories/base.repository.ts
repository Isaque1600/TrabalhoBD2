// Acesso ao MongoDB comum às 4 collections. É a única camada que fala com o driver.
// T é o formato do documento no banco (types/documentos.ts).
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

  // O driver preenche documento._id no próprio objeto.
  async inserir(documento: Document): Promise<Document> {
    await this.colecao.insertOne(documento);
    return documento;
  }

  // Substitui o documento inteiro (PUT). Devolve o documento gravado, ou null se não existe.
  async substituir(id: ObjectId, documento: Document): Promise<WithId<T> | null> {
    return (await this.colecao.findOneAndReplace({ _id: id }, documento, { returnDocument: "after" })) as WithId<T> | null;
  }

  // Altera só os campos informados ($set, no PATCH). Devolve o documento gravado, ou null se não existe.
  async atualizarCampos(id: ObjectId, campos: Document): Promise<WithId<T> | null> {
    return (await this.colecao.findOneAndUpdate({ _id: id }, { $set: campos }, { returnDocument: "after" })) as WithId<T> | null;
  }

  // true se algum documento foi excluído.
  async excluir(id: ObjectId): Promise<boolean> {
    const { deletedCount } = await this.colecao.deleteOne({ _id: id });
    return deletedCount > 0;
  }
}

// Forma pública de um repository, como os services a usam: documentos genéricos,
// sem depender do tipo de cada collection.
export type Repositorio = Pick<
  BaseRepository,
  "nome" | "listar" | "buscarPorId" | "inserir" | "substituir" | "atualizarCampos" | "excluir"
>;
