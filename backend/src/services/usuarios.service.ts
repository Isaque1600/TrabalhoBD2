import { usuariosRepository } from "../repositories/usuarios.repository.js";
import { atualizarUsuario, criarUsuario } from "../schemas/usuarios.schema.js";
import { CrudService } from "./crud.service.js";

// Só Administrador e Gerente criam, editam ou excluem usuários.
// criado_em é gerado no POST e mantido no PUT.
export const usuariosService = new CrudService({
  nome: "usuarios",
  repositorio: usuariosRepository,
  criar: criarUsuario,
  atualizar: atualizarUsuario,
  aoCriar: () => ({ criado_em: new Date() }),
  preservarNoPut: ["criado_em"],
  escritaExigePrivilegio: true,
});
