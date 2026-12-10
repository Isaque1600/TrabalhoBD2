// Raiz da API: configura o Express, liga o router e sobe o servidor.
// As rotas ficam em routes/; o caminho de uma requisição é
// routes → controller → service → repository → MongoDB.
import cors from "cors";
import express from "express";
import { rotaNaoEncontrada, tratarErros } from "./middlewares/erros.js";
import { router } from "./routes/index.js";
import { conectar } from "./utils/db.js";
import { variavelObrigatoria } from "./utils/env.js";

const porta = Number(variavelObrigatoria("PORT"));
const origemPermitida = variavelObrigatoria("CORS_ORIGIN");
await conectar();

const app = express();
app.use(cors({ origin: origemPermitida }));
app.use(express.json());
app.use(router);
app.use(rotaNaoEncontrada);
app.use(tratarErros);

app.listen(porta, () => {
  console.log(`API ouvindo em http://localhost:${porta}`);
});
