import { Router } from "express";
import { crudController } from "../controllers/crud.controller.js";
import { usuariosService } from "../services/usuarios.service.js";

const controller = crudController(usuariosService);

// /api/usuarios
export const usuariosRoutes = Router()
  .get("/", controller.listar)
  .get("/:id", controller.buscar)
  .post("/", controller.criar)
  .put("/:id", controller.substituir)
  .patch("/:id", controller.atualizar)
  .delete("/:id", controller.excluir);
