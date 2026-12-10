// Router central: junta as rotas das 4 collections sob /api.
// Toda rota passa antes pela identificação do usuário (X-Usuario-Id).
import { Router } from "express";
import { identificar } from "../middlewares/identificacao.js";
import { insumosRoutes } from "./insumos.routes.js";
import { produtosRoutes } from "./produtos.routes.js";
import { usuariosRoutes } from "./usuarios.routes.js";
import { vendasRoutes } from "./vendas.routes.js";

const api = Router()
  .use(identificar)
  .use("/usuarios", usuariosRoutes)
  .use("/produtos", produtosRoutes)
  .use("/insumos", insumosRoutes)
  .use("/vendas", vendasRoutes);

export const router = Router().use("/api", api);
