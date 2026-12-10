import { Router } from "express";
import { crudController } from "../controllers/crud.controller.js";
import { produtosService } from "../services/produtos.service.js";

const controller = crudController(produtosService);

// /api/produtos
export const produtosRoutes = Router()
  .get("/", controller.listar)
  .get("/:id", controller.buscar)
  .post("/", controller.criar)
  .put("/:id", controller.substituir)
  .patch("/:id", controller.atualizar)
  .delete("/:id", controller.excluir);
