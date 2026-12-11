import type { Usuario } from "../types/documentos.js";
import { BaseRepository } from "./base.repository.js";

export const usuariosRepository = new BaseRepository<Usuario>("usuarios");
