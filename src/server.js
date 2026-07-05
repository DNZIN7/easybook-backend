require("dotenv").config();
const express = require("express");
const cors = require("cors");

require("./db"); // garante que as tabelas existem antes de subir o servidor

const authRoutes = require("./routes/auth");
const booksRoutes = require("./routes/books");
const pixRoutes = require("./routes/pix");

const app = express();

app.use(cors());
app.use(express.json());

app.get("/api/health", (req, res) => res.json({ ok: true }));

app.use("/api/auth", authRoutes);
app.use("/api/books", booksRoutes);
app.use("/api/pix", pixRoutes);

// Tratamento de erro genérico (evita que o servidor derrube a request sem resposta)
app.use((err, req, res, next) => {
  console.error(err);
  res.status(500).json({ erro: "Erro interno do servidor." });
});

const PORT = process.env.PORT || 3333;
app.listen(PORT, () => {
  console.log(`easybook backend rodando em http://localhost:${PORT}`);
});
