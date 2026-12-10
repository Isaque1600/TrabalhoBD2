import { Router } from "express";
import { crudController } from "../controllers/crud.controller.js";
import { insumosService } from "../services/insumos.service.js";

const controller = crudController(insumosService);

// /api/insumos
export const insumosRoutes = Router()
  .get("/", controller.listar)
  .get("/:id", controller.buscar)
  .post("/", controller.criar)
  .put("/:id", controller.substituir)
  .patch("/:id", controller.atualizar)
  .delete("/:id", controller.excluir);
