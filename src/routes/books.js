const express = require("express");
const db = require("../db");
const { exigirLogin } = require("../middleware/auth");

const router = express.Router();

// GET /api/books - catalogo publico (nao precisa estar logado pra ver)
router.get("/", (req, res) => {
  const livros = db.prepare("SELECT id, titulo, autor, genero, preco_moedas, capa_url FROM books").all();
  res.json({ livros });
});

// GET /api/books/minha-estante - livros que o usuario logado ja comprou
router.get("/minha-estante", exigirLogin, (req, res) => {
  const livros = db
    .prepare(
      `SELECT b.id, b.titulo, b.autor, b.genero, b.arquivo_url
       FROM purchases p JOIN books b ON b.id = p.book_id
       WHERE p.user_id = ?`
    )
    .all(req.userId);
  res.json({ livros });
});

// POST /api/books/:id/comprar - desconta moedas e libera o livro
// Tudo dentro de uma transacao para nao existir o caso de descontar
// a moeda e nao registrar a compra (ou vice-versa).
router.post("/:id/comprar", exigirLogin, (req, res) => {
  const bookId = Number(req.params.id);

  const comprar = db.transaction(() => {
    const livro = db.prepare("SELECT * FROM books WHERE id = ?").get(bookId);
    if (!livro) {
      throw { status: 404, mensagem: "Livro não encontrado." };
    }

    const jaComprou = db
      .prepare("SELECT id FROM purchases WHERE user_id = ? AND book_id = ?")
      .get(req.userId, bookId);
    if (jaComprou) {
      throw { status: 409, mensagem: "Você já tem acesso a esse livro." };
    }

    const user = db.prepare("SELECT * FROM users WHERE id = ?").get(req.userId);
    if (user.moedas < livro.preco_moedas) {
      throw { status: 402, mensagem: "Moedas insuficientes. Compre mais moedas para continuar." };
    }

    db.prepare("UPDATE users SET moedas = moedas - ? WHERE id = ?").run(livro.preco_moedas, req.userId);
    db.prepare("INSERT INTO purchases (user_id, book_id) VALUES (?, ?)").run(req.userId, bookId);

    const saldoAtualizado = db.prepare("SELECT moedas FROM users WHERE id = ?").get(req.userId).moedas;
    return { livro, saldoAtualizado };
  });

  try {
    const { livro, saldoAtualizado } = comprar();
    res.json({
      mensagem: `"${livro.titulo}" liberado.`,
      moedas: saldoAtualizado,
    });
  } catch (e) {
    const status = e.status || 500;
    res.status(status).json({ erro: e.mensagem || "Não foi possível concluir a compra." });
  }
});

module.exports = router;
