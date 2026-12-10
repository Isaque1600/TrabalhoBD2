import { z } from "zod";
import { MSG_PATCH_VAZIO, comCentavos, naoVazio, texto, zDinheiro } from "./comuns.js";

// atualizado_em é gerado pelo servidor a cada gravação do estoque.
const estoque = z
  .object({
    quantidade: z.number().nonnegative(),
    quantidade_minima: z.number().nonnegative(),
  })
  .transform((e) => ({ ...e, atualizado_em: new Date() }));

const camposInsumo = {
  nome: texto,
  unidade: z.enum(["UN", "KG", "G", "L", "ML"]),
  custo_unitario: zDinheiro,
  estoque,
};

// POST e PUT: documento completo. PATCH: só os campos enviados.
export const criarInsumo = z.object(camposInsumo).transform(comCentavos);
export const atualizarInsumo = z.object(camposInsumo).partial().refine(naoVazio, MSG_PATCH_VAZIO).transform(comCentavos);
