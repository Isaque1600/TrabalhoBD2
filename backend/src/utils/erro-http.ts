// Erro com status HTTP, lançado por qualquer camada e convertido em { "erro": "..." }
// pelo middleware de erros (middlewares/erros.ts).
export class ErroHttp extends Error {
  constructor(
    readonly status: number,
    mensagem: string,
  ) {
    super(mensagem);
  }
}
