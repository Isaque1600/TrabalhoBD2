import { produtosRepository } from "../repositories/produtos.repository.js";
import { atualizarProduto, criarProduto } from "../schemas/produtos.schema.js";
import { CrudService } from "./crud.service.js";

export const produtosService = new CrudService({
  nome: "produtos",
  repositorio: produtosRepository,
  criar: criarProduto,
  atualizar: atualizarProduto,
  precoExigePrivilegio: true,
});
