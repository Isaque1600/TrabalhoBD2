import type { Usuario } from "../types/documentos.js";
import { BaseRepository } from "./base.repository.js";

// Também serve à identificação do usuário (middlewares/identificacao.ts).
export const usuariosRepository = new BaseRepository<Usuario>("usuarios");
