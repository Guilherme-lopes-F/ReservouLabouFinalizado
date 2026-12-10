require("dotenv").config();

const express = require("express");
const sequelize = require("./config/database");

// O app web pode acessar a API quando os dois estão rodando neste computador.
function isLocalOrigin(origin) {
  if (!origin) return false;

  try {
    const address = new URL(origin);
    const isWebProtocol = address.protocol === "http:" || address.protocol === "https:";
    const isLocalComputer = address.hostname === "localhost" || address.hostname === "127.0.0.1";
    return isWebProtocol && isLocalComputer;
  } catch {
    return false;
  }
}

// Informa ao navegador quais páginas locais podem chamar a API.
function allowLocalBrowserRequests(req, res, next) {
  const origin = req.headers.origin;

  if (isLocalOrigin(origin)) {
    res.setHeader("Access-Control-Allow-Origin", origin);
    res.setHeader("Vary", "Origin");
    res.setHeader("Access-Control-Allow-Methods", "GET,POST,PUT,DELETE,OPTIONS");
    res.setHeader("Access-Control-Allow-Headers", "Content-Type,Authorization");
  }

  // O navegador envia OPTIONS antes de algumas chamadas para verificar a permissão.
  if (req.method === "OPTIONS") return res.sendStatus(204);
  next();
}

const app = express();
app.use(express.json());
app.use(allowLocalBrowserRequests);
app.use("/api/mobile", require("./routes/mobile.routes"));

app.get("/health", (_req, res) => res.json({ ok: true }));
app.get("/", (_req, res) => res.json({ message: "API ReservouLabou Mobile", health: "/health" }));
app.use((_req, res) => res.status(404).json({ erro: "Rota da API não encontrada." }));

const PORT = process.env.PORT || 3000;

sequelize.sync({ alter: true })
  .then(() => {
    app.listen(PORT, "0.0.0.0", () => {
      console.log(`API mobile disponível em http://localhost:${PORT}/api/mobile`);
      console.log(`Diagnóstico: http://localhost:${PORT}/health`);
    });
  })
  .catch((error) => {
    console.error("Não foi possível conectar/sincronizar o MySQL:", error.message);
    process.exitCode = 1;
  });
