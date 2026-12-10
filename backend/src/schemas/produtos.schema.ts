import { z } from "zod";
import { MSG_PATCH_VAZIO, comCentavos, naoVazio, texto, zDinheiro, zObjectId } from "./comuns.js";

const opcao = z.object({ nome: texto, preco_adicional: zDinheiro }).transform(comCentavos);

const itemFichaTecnica = z.object({
  insumo_id: zObjectId,
  quantidade: z.number().positive(),
});

const camposProduto = {
  nome: texto,
  descricao: z.string().trim().optional(),
  categoria: texto,
  preco: zDinheiro.refine((centavos) => centavos > 0, "o preço deve ser maior que zero"),
  ativo: z.boolean(),
  opcoes: z
    .array(opcao)
    .refine((lista) => new Set(lista.map((o) => o.nome)).size === lista.length, "nomes de opções repetidos"),
  ficha_tecnica: z.array(itemFichaTecnica),
};

// POST e PUT: documento completo. PATCH: só os campos enviados.
export const criarProduto = z
  .object({
    ...camposProduto,
    ativo: camposProduto.ativo.default(true),
    opcoes: camposProduto.opcoes.default([]),
    ficha_tecnica: camposProduto.ficha_tecnica.default([]),
  })
  .transform(comCentavos);
export const atualizarProduto = z.object(camposProduto).partial().refine(naoVazio, MSG_PATCH_VAZIO).transform(comCentavos);
