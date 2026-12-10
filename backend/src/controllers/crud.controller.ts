// Controller genérico: as 4 collections tratam o HTTP do mesmo jeito.
// Lê a requisição (id, corpo, query e usuário), chama o service da collection
// e responde com o status e o documento convertido para o formato da API.
import type { Request, RequestHandler } from "express";
import type { ObjectId } from "mongodb";
import { usuarioDa } from "../middlewares/identificacao.js";
import { zObjectId } from "../schemas/comuns.js";
import type { CrudService } from "../services/crud.service.js";
import { documentoParaApi } from "../utils/dinheiro.js";
import { ErroHttp } from "../utils/erro-http.js";

function idDa(req: Request): ObjectId {
  const resultado = zObjectId.safeParse(req.params.id);
  if (!resultado.success) throw new ErroHttp(400, `id inválido: ${String(req.params.id)}`);
  return resultado.data;
}

export function crudController(service: CrudService) {
  return {
    listar: async (req, res) => {
      res.json(documentoParaApi(await service.listar(req.query)));
    },
    buscar: async (req, res) => {
      res.json(documentoParaApi(await service.buscar(idDa(req))));
    },
    criar: async (req, res) => {
      res.status(201).json(documentoParaApi(await service.criar(usuarioDa(req), req.body)));
    },
    substituir: async (req, res) => {
      const id = idDa(req);
      res.json(documentoParaApi(await service.substituir(usuarioDa(req), id, req.body)));
    },
    atualizar: async (req, res) => {
      const id = idDa(req);
      res.json(documentoParaApi(await service.atualizar(usuarioDa(req), id, req.body)));
    },
    excluir: async (req, res) => {
      const id = idDa(req);
      await service.excluir(usuarioDa(req), id);
      res.status(204).end();
    },
  } satisfies Record<string, RequestHandler>;
}
