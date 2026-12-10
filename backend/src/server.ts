// API REST com rotas genéricas: /api/:colecao serve as 4 collections.
import cors from "cors";
import express, { type Request } from "express";
import type { Collection, Document, ObjectId } from "mongodb";
import { conectar } from "./db.js";
import { documentoParaApi } from "./dinheiro.js";
import { variavelObrigatoria } from "./env.js";
import { ErroHttp, tratarErros } from "./erros.js";
import { definicoesBasicas, ehColecao, filtroDaQuery, zObjectId, type Definicao, type NomeColecao } from "./esquemas.js";
import { alteraPrecos, identificar, usuarioDa } from "./identificacao.js";
import { definicaoVendas } from "./vendas.js";

const porta = Number(variavelObrigatoria("PORT"));
const origemPermitida = variavelObrigatoria("CORS_ORIGIN");
const db = await conectar();

const definicoes: Record<NomeColecao, Definicao> = { ...definicoesBasicas, vendas: definicaoVendas };

// ---------------------------------------------------------------- auxiliares

function colecaoDa(req: Request): { nome: NomeColecao; colecao: Collection<Document> } {
  const nome = String(req.params.colecao);
  if (!ehColecao(nome)) throw new ErroHttp(404, `Collection "${nome}" não existe`);
  return { nome, colecao: db.collection(nome) };
}

function idDa(req: Request): ObjectId {
  const resultado = zObjectId.safeParse(req.params.id);
  if (!resultado.success) throw new ErroHttp(400, `id inválido: ${String(req.params.id)}`);
  return resultado.data;
}


function naoEncontrado(nome: string, id: ObjectId): ErroHttp {
  return new ErroHttp(404, `Documento ${id.toHexString()} não encontrado em "${nome}"`);
}

// Administrador e Gerente podem tudo. Os demais perfis não escrevem em collections
// restritas (usuarios), não excluem vendas e não definem nem alteram preços
// em produtos e insumos. (Nas vendas, preços enviados são ignorados para todos, em vendas.ts.)
function verificarPrivilegio(
  req: Request,
  nome: NomeColecao,
  operacao: "escrita" | "exclusao",
  novo: Document | null,
  atual: Document | null,
): void {
  if (usuarioDa(req).privilegiado) return;
  const definicao = definicoes[nome];
  if (definicao.escritaExigePrivilegio) {
    throw new ErroHttp(403, `Apenas Administrador ou Gerente pode alterar "${nome}"`);
  }
  if (operacao === "exclusao" && definicao.exclusaoExigePrivilegio) {
    throw new ErroHttp(403, `Apenas Administrador ou Gerente pode excluir documentos de "${nome}"`);
  }
  if (definicao.precoExigePrivilegio && novo && alteraPrecos(novo, atual)) {
    throw new ErroHttp(403, "Apenas Administrador ou Gerente pode definir ou alterar preços");
  }
}

// Entrada validada → documento a gravar (vendas consultam o banco; as demais passam direto).
async function montar(
  req: Request,
  definicao: Definicao,
  dados: Record<string, unknown>,
  atual: Document | null,
  parcial: boolean,
): Promise<Document> {
  if (!definicao.montar) return dados;
  return definicao.montar({ db, usuario: usuarioDa(req), dados, atual, parcial });
}

// ---------------------------------------------------------------- app

const app = express();
app.use(cors({ origin: origemPermitida }));
app.use(express.json());
app.use("/api", identificar(db));

// Read: lista, com filtros de igualdade pela query string
app.get("/api/:colecao", async (req, res) => {
  const { colecao } = colecaoDa(req);
  const documentos = await colecao.find(filtroDaQuery(req.query)).sort({ _id: 1 }).toArray();
  res.json(documentoParaApi(documentos));
});

// Read: um documento
app.get("/api/:colecao/:id", async (req, res) => {
  const { nome, colecao } = colecaoDa(req);
  const id = idDa(req);
  const documento = await colecao.findOne({ _id: id });
  if (!documento) throw naoEncontrado(nome, id);
  res.json(documentoParaApi(documento));
});

// Create
app.post("/api/:colecao", async (req, res) => {
  const { nome, colecao } = colecaoDa(req);
  const definicao = definicoes[nome];
  const dados = definicao.criar.parse(req.body);
  verificarPrivilegio(req, nome, "escrita", dados, null);
  const documento: Document = { ...(await montar(req, definicao, dados, null, false)), ...definicao.aoCriar?.() };
  await colecao.insertOne(documento); // o driver preenche documento._id
  res.status(201).json(documentoParaApi(documento));
});

// Update: substitui o documento inteiro (mantém os campos gerados pelo servidor)
app.put("/api/:colecao/:id", async (req, res) => {
  const { nome, colecao } = colecaoDa(req);
  const definicao = definicoes[nome];
  const id = idDa(req);
  const dados = definicao.criar.parse(req.body);

  const atual = await colecao.findOne({ _id: id });
  if (!atual) throw naoEncontrado(nome, id);
  verificarPrivilegio(req, nome, "escrita", dados, atual);
  const novo = await montar(req, definicao, dados, atual, false);
  for (const campo of definicao.preservarNoPut ?? []) {
    if (campo in atual) novo[campo] = atual[campo];
  }

  const atualizado = await colecao.findOneAndReplace({ _id: id }, novo, { returnDocument: "after" });
  if (!atualizado) throw naoEncontrado(nome, id);
  res.json(documentoParaApi(atualizado));
});

// Update: altera só os campos enviados ($set)
app.patch("/api/:colecao/:id", async (req, res) => {
  const { nome, colecao } = colecaoDa(req);
  const definicao = definicoes[nome];
  const id = idDa(req);
  const dados = definicao.atualizar.parse(req.body);

  const atual = await colecao.findOne({ _id: id });
  if (!atual) throw naoEncontrado(nome, id);
  verificarPrivilegio(req, nome, "escrita", dados, atual);
  const campos = await montar(req, definicao, dados, atual, true);

  const atualizado = await colecao.findOneAndUpdate({ _id: id }, { $set: campos }, { returnDocument: "after" });
  if (!atualizado) throw naoEncontrado(nome, id);
  res.json(documentoParaApi(atualizado));
});

// Delete
app.delete("/api/:colecao/:id", async (req, res) => {
  const { nome, colecao } = colecaoDa(req);
  const id = idDa(req);
  verificarPrivilegio(req, nome, "exclusao", null, null);
  const { deletedCount } = await colecao.deleteOne({ _id: id });
  if (deletedCount === 0) throw naoEncontrado(nome, id);
  res.status(204).end();
});

app.use((req) => {
  throw new ErroHttp(404, `Rota não encontrada: ${req.method} ${req.path}`);
});
app.use(tratarErros);

app.listen(porta, () => {
  console.log(`API ouvindo em http://localhost:${porta}`);
});
