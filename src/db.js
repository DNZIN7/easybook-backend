const path = require("path");
const Database = require("better-sqlite3");

const dbPath = path.join(__dirname, "..", "data", "easybook.sqlite");
const db = new Database(dbPath);

db.pragma("journal_mode = WAL");
db.pragma("foreign_keys = ON");

db.exec(`
  CREATE TABLE IF NOT EXISTS users (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    nome TEXT NOT NULL,
    email TEXT NOT NULL UNIQUE,
    senha_hash TEXT NOT NULL,
    moedas INTEGER NOT NULL DEFAULT 0,
    criado_em TEXT NOT NULL DEFAULT (datetime('now'))
  );

  CREATE TABLE IF NOT EXISTS books (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    titulo TEXT NOT NULL,
    autor TEXT NOT NULL,
    genero TEXT NOT NULL,
    preco_moedas INTEGER NOT NULL DEFAULT 5,
    capa_url TEXT,
    arquivo_url TEXT
  );

  CREATE TABLE IF NOT EXISTS purchases (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    user_id INTEGER NOT NULL REFERENCES users(id),
    book_id INTEGER NOT NULL REFERENCES books(id),
    criado_em TEXT NOT NULL DEFAULT (datetime('now')),
    UNIQUE(user_id, book_id)
  );

  CREATE TABLE IF NOT EXISTS pix_charges (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    user_id INTEGER NOT NULL REFERENCES users(id),
    txid TEXT NOT NULL UNIQUE,
    valor REAL NOT NULL,
    moedas INTEGER NOT NULL,
    status TEXT NOT NULL DEFAULT 'pendente', -- pendente | pago
    criado_em TEXT NOT NULL DEFAULT (datetime('now')),
    pago_em TEXT
  );
`);

// Semente inicial de livros, so roda se a tabela estiver vazia.
// Troque/adicione linhas aqui para colocar o catalogo real.
const totalBooks = db.prepare("SELECT COUNT(*) as n FROM books").get().n;
if (totalBooks === 0) {
  const insert = db.prepare(`
    INSERT INTO books (titulo, autor, genero, preco_moedas, capa_url)
    VALUES (@titulo, @autor, @genero, @preco_moedas, @capa_url)
  `);
  const seed = db.transaction((livros) => {
    for (const livro of livros) insert.run(livro);
  });
  seed([
    { titulo: "O Jardim de Vidro", autor: "Marina Coelho", genero: "Ficção", preco_moedas: 5, capa_url: null },
    { titulo: "Cartas para o Norte", autor: "Bruno Aires", genero: "Romance", preco_moedas: 5, capa_url: null },
    { titulo: "A Última Chave", autor: "Diego Farias", genero: "Fantasia", preco_moedas: 5, capa_url: null },
    { titulo: "Mente & Máquina", autor: "Renata Sousa", genero: "Não-ficção", preco_moedas: 5, capa_url: null },
    { titulo: "Sete Léguas", autor: "Alan Torres", genero: "Fantasia", preco_moedas: 5, capa_url: null },
    { titulo: "Café das Seis", autor: "Júlia Prado", genero: "Romance", preco_moedas: 5, capa_url: null },
  ]);
}

module.exports = db;
