import { z } from "zod";
import { MSG_PATCH_VAZIO, naoVazio, texto } from "./comuns.js";

const camposUsuario = {
  nome: texto,
  email: z.string().trim().toLowerCase().pipe(z.email()),
  perfil: texto,
  ativo: z.boolean(),
};

// POST e PUT: documento completo. PATCH: só os campos enviados.
export const criarUsuario = z.object({ ...camposUsuario, ativo: camposUsuario.ativo.default(true) });
export const atualizarUsuario = z.object(camposUsuario).partial().refine(naoVazio, MSG_PATCH_VAZIO);
