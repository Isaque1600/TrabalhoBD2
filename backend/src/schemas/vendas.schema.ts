// Entrada das vendas: o cliente envia só os produtos, as quantidades e os nomes
// das opções. Nome, preços, atendente e total são preenchidos pelo vendas.service.ts.
import { z } from "zod";
import { MSG_PATCH_VAZIO, naoVazio, texto, zObjectId } from "./comuns.js";

const itemEntrada = z.object({
  produto_id: zObjectId,
  quantidade: z.number().int().positive(),
  // Só os nomes das opções ("Bacon extra"); o preço vem do banco. Um "preco" no
  // item não faz parte do esquema e é descartado pelo zod.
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

// POST e PUT: documento completo. PATCH: só os campos enviados.
export const criarVenda = z.object({
  ...camposVenda,
  data_venda: camposVenda.data_venda.optional(),
  mesa: camposVenda.mesa.optional(),
  status: camposVenda.status.default("ABERTA"),
  forma_pagamento: camposVenda.forma_pagamento.optional(),
});
export const atualizarVenda = z.object(camposVenda).partial().refine(naoVazio, MSG_PATCH_VAZIO);
