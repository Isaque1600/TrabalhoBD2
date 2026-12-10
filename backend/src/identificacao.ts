// Identificação do usuário pelo cabeçalho X-Usuario-Id e regras de privilégio.
// Não há login: é uma simplificação aceita para o trabalho acadêmico, e não
// oferece segurança real (qualquer um pode enviar o id de outro usuário).
import type { Request, RequestHandler } from "express";
import { ObjectId, type Db, type Document } from "mongodb";
import { ErroHttp } from "./erros.js";
import { zObjectId } from "./esquemas.js";
import type { Usuario } from "./tipos.js";

export const PERFIS_PRIVILEGIADOS = ["Administrador", "Gerente"];

export interface UsuarioAtual {
  _id: ObjectId;
  nome: string;
  perfil: string;
  privilegiado: boolean;
}

declare global {
  namespace Express {
    interface Request {
      usuario?: UsuarioAtual;
    }
  }
}

// A tela de seleção do front lista os usuários antes de alguém ser escolhido.
function rotaAberta(req: Request): boolean {
  return req.method === "GET" && req.path.replace(/\/$/, "") === "/usuarios";
}

export function identificar(db: Db): RequestHandler {
  return async (req, _res, next) => {
    if (rotaAberta(req)) return next();

    const cabecalho = req.get("X-Usuario-Id");
    if (!cabecalho) throw new ErroHttp(401, "Informe o usuário no cabeçalho X-Usuario-Id");
    const id = zObjectId.safeParse(cabecalho);
    if (!id.success) throw new ErroHttp(401, `X-Usuario-Id inválido: ${cabecalho}`);

    const usuario = await db.collection<Usuario>("usuarios").findOne({ _id: id.data });
    if (!usuario) throw new ErroHttp(401, `Usuário ${cabecalho} não encontrado`);
    if (!usuario.ativo) throw new ErroHttp(403, `O usuário ${usuario.nome} está inativo e não tem mais acesso ao sistema`);

    req.usuario = {
      _id: id.data,
      nome: usuario.nome,
      perfil: usuario.perfil,
      privilegiado: PERFIS_PRIVILEGIADOS.includes(usuario.perfil),
    };
    next();
  };
}

export function usuarioDa(req: Request): UsuarioAtual {
  if (!req.usuario) throw new ErroHttp(401, "Informe o usuário no cabeçalho X-Usuario-Id");
  return req.usuario;
}

// Valores de dinheiro de um documento (formato do banco) com um caminho estável.
// Itens de array com "nome" usam o nome como chave, para comparar opções pelo nome:
//   preco_centavos, opcoes[Bacon extra].preco_adicional_centavos
function valoresDeDinheiro(valor: unknown, caminho = "", saida = new Map<string, number>()): Map<string, number> {
  if (Array.isArray(valor)) {
    valor.forEach((item: unknown, indice) => {
      const nome = item !== null && typeof item === "object" && "nome" in item ? item.nome : undefined;
      valoresDeDinheiro(item, `${caminho}[${typeof nome === "string" ? nome : indice}]`, saida);
    });
  } else if (valor !== null && typeof valor === "object" && !(valor instanceof ObjectId) && !(valor instanceof Date)) {
    for (const [chave, v] of Object.entries(valor)) {
      const caminhoFilho = caminho ? `${caminho}.${chave}` : chave;
      if (chave.endsWith("_centavos") && typeof v === "number") saida.set(caminhoFilho, v);
      else valoresDeDinheiro(v, caminhoFilho, saida);
    }
  }
  return saida;
}

// true se "novo" define algum preço que não existia em "atual" ou que tinha outro valor.
// Remover uma opção não conta como alterar preço.
export function alteraPrecos(novo: Document, atual: Document | null): boolean {
  const antes = atual ? valoresDeDinheiro(atual) : new Map<string, number>();
  for (const [caminho, valor] of valoresDeDinheiro(novo)) {
    if (antes.get(caminho) !== valor) return true;
  }
  return false;
}
