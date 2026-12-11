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
  criar: z.ZodType<Documento>;
  atualizar: z.ZodType<Documento>;
  aoCriar?: () => Documento;
  preservarNoPut?: string[];
  escritaExigePrivilegio?: boolean;
  precoExigePrivilegio?: boolean;
  exclusaoExigePrivilegio?: boolean;
}

export class CrudService {
  constructor(protected readonly config: ConfiguracaoColecao) {}

  private get repositorio(): Repositorio {
    return this.config.repositorio;
  }

  listar(query: Record<string, unknown>): Promise<Document[]> {
    return this.repositorio.listar(filtroDaQuery(query));
  }

  async buscar(id: ObjectId): Promise<Document> {
    const documento = await this.repositorio.buscarPorId(id);
    if (!documento) throw this.naoEncontrado(id);
    return documento;
  }

  async criar(usuario: UsuarioAtual, corpo: unknown): Promise<Document> {
    const dados = this.config.criar.parse(corpo);
    this.verificarPrivilegio(usuario, "escrita", dados, null);
    const documento = { ...(await this.montar(usuario, dados, null, false)), ...this.config.aoCriar?.() };
    return this.repositorio.inserir(documento);
  }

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

  async atualizar(usuario: UsuarioAtual, id: ObjectId, corpo: unknown): Promise<Document> {
    const dados = this.config.atualizar.parse(corpo);
    const atual = await this.buscar(id);
    this.verificarPrivilegio(usuario, "escrita", dados, atual);
    const campos = await this.montar(usuario, dados, atual, true);
    const atualizado = await this.repositorio.atualizarCampos(id, campos);
    if (!atualizado) throw this.naoEncontrado(id);
    return atualizado;
  }

  async excluir(usuario: UsuarioAtual, id: ObjectId): Promise<void> {
    this.verificarPrivilegio(usuario, "exclusao", null, null);
    if (!(await this.repositorio.excluir(id))) throw this.naoEncontrado(id);
  }

  protected async montar(
    _usuario: UsuarioAtual,
    dados: Documento,
    _atual: Document | null,
    _parcial: boolean,
  ): Promise<Documento> {
    return dados;
  }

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
