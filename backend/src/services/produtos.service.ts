import { produtosRepository } from "../repositories/produtos.repository.js";
import { atualizarProduto, criarProduto } from "../schemas/produtos.schema.js";
import { CrudService } from "./crud.service.js";

// Só Administrador e Gerente definem ou alteram preço e preço adicional das opções.
export const produtosService = new CrudService({
  nome: "produtos",
  repositorio: produtosRepository,
  criar: criarProduto,
  atualizar: atualizarProduto,
  precoExigePrivilegio: true,
});
