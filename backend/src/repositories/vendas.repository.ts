import type { Venda } from "../types/documentos.js";
import { BaseRepository } from "./base.repository.js";

export const vendasRepository = new BaseRepository<Venda>("vendas");
