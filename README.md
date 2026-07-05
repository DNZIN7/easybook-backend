# easybook — backend

Servidor em Node.js + Express que dá vida ao site: cadastro, login, saldo de
moedas e cobrança Pix. Usa SQLite (um arquivo só, sem precisar instalar banco
de dados separado) para você já rodar tudo localmente.

## 1. Instalar

Você vai precisar do [Node.js](https://nodejs.org) instalado (versão 18 ou mais nova).

```bash
cd easybook-backend
npm install
cp .env.example .env
```

Abra o `.env` e confira os valores (a chave Pix já vem preenchida com a sua).

## 2. Rodar

```bash
npm run dev
```

Se aparecer `easybook backend rodando em http://localhost:3333`, deu certo.

## 3. Testar com curl

**Criar uma conta** (já ganha 5 moedas de bônus):
```bash
curl -X POST http://localhost:3333/api/auth/cadastro \
  -H "Content-Type: application/json" \
  -d '{"nome":"Ana Silva","email":"ana@teste.com","senha":"senha1234"}'
```
Isso devolve um `token` — copie ele para os próximos passos.

**Ver o catálogo:**
```bash
curl http://localhost:3333/api/books
```

**Gerar uma cobrança Pix** (troque `SEU_TOKEN`):
```bash
curl -X POST http://localhost:3333/api/pix/cobranca \
  -H "Content-Type: application/json" \
  -H "Authorization: Bearer SEU_TOKEN" \
  -d '{"pacote": 20}'
```
Isso devolve um `txid` e o `payload` (o código Pix "copia e cola" já com o
valor certo). Cole esse `payload` em qualquer app de banco para conferir que
o valor aparece sozinho.

**Simular o pagamento confirmado** (só funciona em desenvolvimento, veja o
aviso em `src/routes/pix.js`):
```bash
curl -X POST http://localhost:3333/api/pix/dev/simular/TXID_QUE_VOCE_RECEBEU
```

**Comprar um livro** (desconta 5 moedas):
```bash
curl -X POST http://localhost:3333/api/books/1/comprar \
  -H "Authorization: Bearer SEU_TOKEN"
```

## 4. Ligar ao front-end

No arquivo `easybook.html`, troque as funções que hoje só mexem em
variáveis do JavaScript (`handleCadastro`, `buyBook`, `openPix`,
`simulateWebhook`) por chamadas `fetch()` para essas rotas. Por exemplo,
o cadastro passaria a ser:

```js
const resp = await fetch("http://localhost:3333/api/auth/cadastro", {
  method: "POST",
  headers: { "Content-Type": "application/json" },
  body: JSON.stringify({ nome, email, senha }),
});
const dados = await resp.json();
// guarde dados.token (ex: numa variável ou em memória) e use nas próximas chamadas
```

Posso fazer essa ligação completa no `easybook.html` quando você quiser —
é só pedir.

## 5. Antes de colocar no ar de verdade

- [ ] Trocar `JWT_SECRET` no `.env` por um valor aleatório e longo.
- [ ] Contratar um provedor Pix (Mercado Pago, Efí ou Asaas) e seguir a
      documentação dele para: (1) criar a cobrança pela API dele em vez do
      payload manual, e (2) validar o webhook do jeito específico dele.
      Isso substitui a verificação genérica que está em `src/routes/pix.js`.
- [ ] Remover ou manter travada a rota `/api/pix/dev/simular/:txid`
      (ela já só existe fora de produção, mas confirme isso no ambiente real).
- [ ] Trocar o SQLite por PostgreSQL se esperar muitos usuários simultâneos
      (o código muda pouco — a lógica das rotas continua a mesma).
- [ ] Colocar o backend atrás de HTTPS (qualquer host como Railway, Render ou
      Fly.io já cuida disso automaticamente).
- [ ] Escrever Termos de Uso e Política de Privacidade (você guarda e-mail e
      senha de usuários — isso exige adequação à LGPD).

## Estrutura de pastas

```
easybook-backend/
├── src/
│   ├── server.js        # inicializa o Express e as rotas
│   ├── db.js             # banco SQLite + tabelas + livros iniciais
│   ├── middleware/
│   │   └── auth.js       # confere o token de login (JWT)
│   ├── routes/
│   │   ├── auth.js       # /api/auth/cadastro, /login, /me
│   │   ├── books.js      # /api/books, /api/books/:id/comprar
│   │   └── pix.js        # /api/pix/cobranca, /webhook, /status
│   └── utils/
│       └── pix.js        # gera o código Pix (BR Code) com valor embutido
├── data/
│   └── easybook.sqlite   # criado automaticamente na primeira execução
├── .env.example
└── package.json
```
