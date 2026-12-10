// Identificação do usuário pelo cabeçalho X-Usuario-Id.
// Não há login: é uma simplificação aceita para o trabalho acadêmico, e não
// oferece segurança real (qualquer um pode enviar o id de outro usuário).
import type { Request, RequestHandler } from "express";
import { usuariosRepository } from "../repositories/usuarios.repository.js";
import { zObjectId } from "../schemas/comuns.js";
import type { UsuarioAtual } from "../types/documentos.js";
import { ErroHttp } from "../utils/erro-http.js";
import { ehPrivilegiado } from "../utils/privilegios.js";

declare global {
  namespace Express {
    interface Request {
      usuario?: UsuarioAtual;
    }
  }
}

// A tela de seleção do front lista os usuários antes de alguém ser escolhido.
// Montado sob /api, então req.path é "/usuarios".
function rotaAberta(req: Request): boolean {
  return req.method === "GET" && req.path.replace(/\/$/, "") === "/usuarios";
}

export const identificar: RequestHandler = async (req, _res, next) => {
  if (rotaAberta(req)) return next();

  const cabecalho = req.get("X-Usuario-Id");
  if (!cabecalho) throw new ErroHttp(401, "Informe o usuário no cabeçalho X-Usuario-Id");
  const id = zObjectId.safeParse(cabecalho);
  if (!id.success) throw new ErroHttp(401, `X-Usuario-Id inválido: ${cabecalho}`);

  const usuario = await usuariosRepository.buscarPorId(id.data);
  if (!usuario) throw new ErroHttp(401, `Usuário ${cabecalho} não encontrado`);
  if (!usuario.ativo) throw new ErroHttp(403, `O usuário ${usuario.nome} está inativo e não tem mais acesso ao sistema`);

  req.usuario = {
    _id: id.data,
    nome: usuario.nome,
    perfil: usuario.perfil,
    privilegiado: ehPrivilegiado(usuario.perfil),
  };
  next();
};

export function usuarioDa(req: Request): UsuarioAtual {
  if (!req.usuario) throw new ErroHttp(401, "Informe o usuário no cabeçalho X-Usuario-Id");
  return req.usuario;
}
