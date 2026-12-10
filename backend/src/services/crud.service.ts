// Regras comuns do CRUD: valida a entrada com zod, verifica os privilégios do
// usuário e chama o repository. Não conhece HTTP: recebe dados e devolve
// documentos no formato do banco (a conversão para a API fica no controller).
import type { Document, ObjectId } from "mongodb";
import type { z } from "zod";
import type { Repositorio } from "../repositories/base.repository.js";
import { filtroDaQuery } from "../schemas/filtros.js";
import type { Documento } from "../schemas/comuns.js";
import type { UsuarioAtual } from "../types/documentos.js";
import { ErroHttp } from "../utils/erro-http.js";
import { alteraPrecos } from "../utils/privilegios.js";

export interface ConfiguracaoColecao {
  nome: string;
  repositorio: Repositorio;
  criar: z.ZodType<Documento>; // POST e PUT: documento completo
  atualizar: z.ZodType<Documento>; // PATCH: só os campos enviados
  aoCriar?: () => Documento; // campos gerados pelo servidor no POST
  preservarNoPut?: string[]; // campos do servidor mantidos quando o PUT substitui o documento
  escritaExigePrivilegio?: boolean; // POST, PUT, PATCH e DELETE só para Administrador e Gerente
  precoExigePrivilegio?: boolean; // definir ou alterar preços só para Administrador e Gerente
  exclusaoExigePrivilegio?: boolean; // DELETE só para Administrador e Gerente
}

export class CrudService {
  constructor(protected readonly config: ConfiguracaoColecao) {}

  private get repositorio(): Repositorio {
    return this.config.repositorio;
  }

  // Read: lista, com filtros de igualdade pela query string.
  listar(query: Record<string, unknown>): Promise<Document[]> {
    return this.repositorio.listar(filtroDaQuery(query));
  }

  // Read: um documento.
  async buscar(id: ObjectId): Promise<Document> {
    const documento = await this.repositorio.buscarPorId(id);
    if (!documento) throw this.naoEncontrado(id);
    return documento;
  }

  // Create.
  async criar(usuario: UsuarioAtual, corpo: unknown): Promise<Document> {
    const dados = this.config.criar.parse(corpo);
    this.verificarPrivilegio(usuario, "escrita", dados, null);
    const documento = { ...(await this.montar(usuario, dados, null, false)), ...this.config.aoCriar?.() };
    return this.repositorio.inserir(documento);
  }

  // Update (PUT): substitui o documento inteiro, mantendo os campos gerados pelo servidor.
  async substituir(usuario: UsuarioAtual, id: ObjectId, corpo: unknown): Promise<Document> {
    const dados = this.config.criar.parse(corpo);
    const atual = await this.buscar(id);
    this.verificarPrivilegio(usuario, "escrita", dados, atual);
    const novo = await this.montar(usuario, dados, atual, false);
    for (const campo of this.config.preservarNoPut ?? []) {
      if (campo in atual) novo[campo] = atual[campo];
    }
    const atualizado = await this.repositorio.substituir(id, novo);
    if (!atualizado) throw this.naoEncontrado(id);
    return atualizado;
  }

  // Update (PATCH): altera só os campos enviados.
  async atualizar(usuario: UsuarioAtual, id: ObjectId, corpo: unknown): Promise<Document> {
    const dados = this.config.atualizar.parse(corpo);
    const atual = await this.buscar(id);
    this.verificarPrivilegio(usuario, "escrita", dados, atual);
    const campos = await this.montar(usuario, dados, atual, true);
    const atualizado = await this.repositorio.atualizarCampos(id, campos);
    if (!atualizado) throw this.naoEncontrado(id);
    return atualizado;
  }

  // Delete.
  async excluir(usuario: UsuarioAtual, id: ObjectId): Promise<void> {
    this.verificarPrivilegio(usuario, "exclusao", null, null);
    if (!(await this.repositorio.excluir(id))) throw this.naoEncontrado(id);
  }

  // Converte a entrada validada no documento a gravar. Por padrão passa direto;
  // vendas.service.ts sobrescreve, porque os preços e o total dependem do banco.
  // No PATCH (parcial), devolve só os campos do $set.
  protected async montar(
    _usuario: UsuarioAtual,
    dados: Documento,
    _atual: Document | null,
    _parcial: boolean,
  ): Promise<Documento> {
    return dados;
  }

  // Administrador e Gerente podem tudo. Os demais perfis não escrevem em collections
  // restritas (usuarios), não excluem vendas e não definem nem alteram preços
  // em produtos e insumos. (Nas vendas, preços enviados são ignorados para todos.)
  private verificarPrivilegio(
    usuario: UsuarioAtual,
    operacao: "escrita" | "exclusao",
    novo: Document | null,
    atual: Document | null,
  ): void {
    if (usuario.privilegiado) return;
    const { nome, escritaExigePrivilegio, exclusaoExigePrivilegio, precoExigePrivilegio } = this.config;
    if (escritaExigePrivilegio) {
      throw new ErroHttp(403, `Apenas Administrador ou Gerente pode alterar "${nome}"`);
    }
    if (operacao === "exclusao" && exclusaoExigePrivilegio) {
      throw new ErroHttp(403, `Apenas Administrador ou Gerente pode excluir documentos de "${nome}"`);
    }
    if (precoExigePrivilegio && novo && alteraPrecos(novo, atual)) {
      throw new ErroHttp(403, "Apenas Administrador ou Gerente pode definir ou alterar preços");
    }
  }

  private naoEncontrado(id: ObjectId): ErroHttp {
    return new ErroHttp(404, `Documento ${id.toHexString()} não encontrado em "${this.config.nome}"`);
  }
}
