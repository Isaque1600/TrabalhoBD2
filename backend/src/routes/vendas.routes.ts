import { Router } from "express";
import { crudController } from "../controllers/crud.controller.js";
import { vendasService } from "../services/vendas.service.js";

const controller = crudController(vendasService);

// /api/vendas
export const vendasRoutes = Router()
  .get("/", controller.listar)
  .get("/:id", controller.buscar)
  .post("/", controller.criar)
  .put("/:id", controller.substituir)
  .patch("/:id", controller.atualizar)
  .delete("/:id", controller.excluir);
