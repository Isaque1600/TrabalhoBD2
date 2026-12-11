import { insumosRepository } from "../repositories/insumos.repository.js";
import { atualizarInsumo, criarInsumo } from "../schemas/insumos.schema.js";
import { CrudService } from "./crud.service.js";

export const insumosService = new CrudService({
  nome: "insumos",
  repositorio: insumosRepository,
  criar: criarInsumo,
  atualizar: atualizarInsumo,
  precoExigePrivilegio: true,
});
