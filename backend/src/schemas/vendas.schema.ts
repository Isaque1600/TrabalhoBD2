import { z } from "zod";
import { MSG_PATCH_VAZIO, naoVazio, texto, zObjectId } from "./comuns.js";

const itemEntrada = z.object({
  produto_id: zObjectId,
  quantidade: z.number().int().positive(),
  opcoes: z
    .array(texto)
    .default([])
    .refine((lista) => new Set(lista).size === lista.length, "opção repetida no item"),
  observacao: texto.optional(),
});

export type ItemEntrada = z.infer<typeof itemEntrada>;

const camposVenda = {
  data_venda: z.iso.datetime({ offset: true }).transform((data) => new Date(data)),
  tipo_atendimento: z.enum(["MESA", "BALCAO", "DELIVERY"]),
  mesa: z.number().int().positive(),
  status: z.enum(["ABERTA", "EM_PREPARO", "ENTREGUE", "PAGA", "CANCELADA"]),
  forma_pagamento: z.enum(["DINHEIRO", "DEBITO", "CREDITO", "PIX"]),
  itens: z.array(itemEntrada).min(1, "a venda precisa de ao menos um item"),
};

export const criarVenda = z.object({
  ...camposVenda,
  data_venda: camposVenda.data_venda.optional(),
  mesa: camposVenda.mesa.optional(),
  status: camposVenda.status.default("ABERTA"),
  forma_pagamento: camposVenda.forma_pagamento.optional(),
});
export const atualizarVenda = z.object(camposVenda).partial().refine(naoVazio, MSG_PATCH_VAZIO);
