import type { ErrorRequestHandler } from "express";
import { MongoServerError } from "mongodb";
import { z } from "zod";

// Erro com status HTTP, lançado pelas rotas e convertido em { "erro": "..." }.
export class ErroHttp extends Error {
  constructor(
    readonly status: number,
    mensagem: string,
  ) {
    super(mensagem);
  }
}

function mensagemDoZod(erro: z.ZodError): string {
  return erro.issues
    .map((issue) => (issue.path.length > 0 ? `${issue.path.join(".")}: ${issue.message}` : issue.message))
    .join("; ");
}

export const tratarErros: ErrorRequestHandler = (erro, _req, res, _next) => {
  if (erro instanceof ErroHttp) {
    res.status(erro.status).json({ erro: erro.message });
    return;
  }
  if (erro instanceof z.ZodError) {
    res.status(400).json({ erro: mensagemDoZod(erro) });
    return;
  }
  // Índice único violado (usuarios.email, produtos.nome, insumos.nome).
  if (erro instanceof MongoServerError && erro.code === 11000) {
    const [campo, valor] = Object.entries(erro.keyValue ?? {})[0] ?? ["campo único", ""];
    res.status(409).json({ erro: `Já existe um documento com ${campo} = ${JSON.stringify(valor)}` });
    return;
  }
  // Erros do express.json(), como corpo que não é JSON válido.
  if (typeof erro?.status === "number" && erro.status >= 400 && erro.status < 500) {
    const mensagem = erro.type === "entity.parse.failed" ? "Corpo da requisição não é um JSON válido" : String(erro.message);
    res.status(erro.status).json({ erro: mensagem });
    return;
  }
  console.error(erro);
  res.status(500).json({ erro: "Erro interno no servidor" });
};
