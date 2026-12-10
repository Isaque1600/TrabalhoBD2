import type { ObjectId, WithId } from "mongodb";
import type { Produto } from "../types/documentos.js";
import { BaseRepository } from "./base.repository.js";

class ProdutosRepository extends BaseRepository<Produto> {
  constructor() {
    super("produtos");
  }

  // Produtos dos itens de uma venda, numa única consulta (vendas.service.ts).
  async buscarPorIds(ids: ObjectId[]): Promise<WithId<Produto>[]> {
    return this.listar({ _id: { $in: ids } });
  }
}

export const produtosRepository = new ProdutosRepository();
