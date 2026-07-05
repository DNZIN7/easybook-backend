const express = require("express");
const bcrypt = require("bcryptjs");
const db = require("../db");
const { gerarToken, exigirLogin } = require("../middleware/auth");

const router = express.Router();
const BONUS_CADASTRO = 5;

function validarEmail(email) {
  return /^\S+@\S+\.\S+$/.test(email);
}

// POST /api/auth/cadastro
router.post("/cadastro", async (req, res) => {
  const { nome, email, senha } = req.body;

  if (!nome || nome.trim().length < 3) {
    return res.status(400).json({ erro: "Informe seu nome completo." });
  }
  if (!email || !validarEmail(email)) {
    return res.status(400).json({ erro: "Informe um e-mail válido." });
  }
  if (!senha || senha.length < 8) {
    return res.status(400).json({ erro: "A senha precisa ter no mínimo 8 caracteres." });
  }

  const jaExiste = db.prepare("SELECT id FROM users WHERE email = ?").get(email.toLowerCase());
  if (jaExiste) {
    return res.status(409).json({ erro: "Já existe uma conta com esse e-mail." });
  }

  const senhaHash = await bcrypt.hash(senha, 10);

  const resultado = db
    .prepare("INSERT INTO users (nome, email, senha_hash, moedas) VALUES (?, ?, ?, ?)")
    .run(nome.trim(), email.toLowerCase(), senhaHash, BONUS_CADASTRO);

  const token = gerarToken(resultado.lastInsertRowid);

  res.status(201).json({
    token,
    usuario: {
      id: resultado.lastInsertRowid,
      nome: nome.trim(),
      email: email.toLowerCase(),
      moedas: BONUS_CADASTRO,
    },
  });
});

// POST /api/auth/login
router.post("/login", async (req, res) => {
  const { email, senha } = req.body;

  if (!email || !senha) {
    return res.status(400).json({ erro: "Informe e-mail e senha." });
  }

  const user = db.prepare("SELECT * FROM users WHERE email = ?").get(email.toLowerCase());
  if (!user) {
    return res.status(401).json({ erro: "E-mail ou senha incorretos." });
  }

  const senhaOk = await bcrypt.compare(senha, user.senha_hash);
  if (!senhaOk) {
    return res.status(401).json({ erro: "E-mail ou senha incorretos." });
  }

  const token = gerarToken(user.id);

  res.json({
    token,
    usuario: { id: user.id, nome: user.nome, email: user.email, moedas: user.moedas },
  });
});

// GET /api/auth/me  (rota protegida - usada para checar se o token ainda é válido
// e para o front-end atualizar o saldo de moedas exibido no topo do site)
router.get("/me", exigirLogin, (req, res) => {
  const user = db.prepare("SELECT id, nome, email, moedas FROM users WHERE id = ?").get(req.userId);
  if (!user) return res.status(404).json({ erro: "Usuário não encontrado." });
  res.json({ usuario: user });
});

module.exports = router;
