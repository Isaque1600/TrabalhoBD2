import type { Insumo } from "../types/documentos.js";
import { BaseRepository } from "./base.repository.js";

export const insumosRepository = new BaseRepository<Insumo>("insumos");
