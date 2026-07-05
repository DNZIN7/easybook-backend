const express = require("express");
const crypto = require("crypto");
const db = require("../db");
const { exigirLogin } = require("../middleware/auth");
const { buildPixPayload } = require("../utils/pix");

const router = express.Router();

const PACOTES = {
  5: 5,
  20: 20,
  50: 50,
}; // pacote -> moedas (aqui 1 moeda = R$ 1,00, poderia ter bonus por volume)

// POST /api/pix/cobranca - usuario logado escolhe um pacote e recebe o codigo Pix
router.post("/cobranca", exigirLogin, (req, res) => {
  const pacote = Number(req.body.pacote);
  const moedas = PACOTES[pacote];

  if (!moedas) {
    return res.status(400).json({ erro: "Pacote inválido." });
  }

  const txid = "EB" + crypto.randomBytes(8).toString("hex").toUpperCase();

  db.prepare(
    "INSERT INTO pix_charges (user_id, txid, valor, moedas, status) VALUES (?, ?, ?, ?, 'pendente')"
  ).run(req.userId, txid, pacote, moedas);

  const payload = buildPixPayload({
    chave: process.env.PIX_CHAVE,
    valor: pacote,
    nome: process.env.PIX_NOME,
    cidade: process.env.PIX_CIDADE,
    txid,
  });

  res.status(201).json({ txid, valor: pacote, moedas, payload });
});

// GET /api/pix/status/:txid - o front-end fica perguntando isso (polling) a cada
// poucos segundos pra saber quando pode fechar a tela e mostrar "moedas creditadas".
router.get("/status/:txid", exigirLogin, (req, res) => {
  const cobranca = db
    .prepare("SELECT status FROM pix_charges WHERE txid = ? AND user_id = ?")
    .get(req.params.txid, req.userId);

  if (!cobranca) return res.status(404).json({ erro: "Cobrança não encontrada." });
  res.json({ status: cobranca.status });
});

// Credita as moedas de uma cobranca pendente. So roda uma vez por txid mesmo
// que o provedor avise duas vezes (idempotencia), o que evita duplicar saldo.
const creditarCobranca = db.transaction((txid) => {
  const cobranca = db.prepare("SELECT * FROM pix_charges WHERE txid = ?").get(txid);
  if (!cobranca) return { ok: false, motivo: "txid desconhecido" };
  if (cobranca.status === "pago") return { ok: true, jaProcessado: true };

  db.prepare("UPDATE pix_charges SET status = 'pago', pago_em = datetime('now') WHERE txid = ?").run(txid);
  db.prepare("UPDATE users SET moedas = moedas + ? WHERE id = ?").run(cobranca.moedas, cobranca.user_id);

  return { ok: true, jaProcessado: false, moedas: cobranca.moedas, userId: cobranca.user_id };
});

// ============================================================================
// POST /api/pix/webhook
//
// ESTA É A ROTA MAIS IMPORTANTE DO SISTEMA DE MOEDAS.
// É ela — e só ela — que credita moedas de verdade. Nunca crie um endpoint
// que credite moedas a partir de um clique do usuário no navegador.
//
// Como está agora, ela verifica uma assinatura genérica (HMAC com um segredo
// compartilhado) só para você conseguir testar o fluxo completo. QUANDO VOCÊ
// CONTRATAR UM PROVEDOR PIX DE VERDADE (Mercado Pago, Efí, Asaas...), troque
// o corpo desta função pelo mecanismo de verificação específico dele:
//
//   - Cada provedor tem seu próprio jeito de assinar o webhook
//     (ex.: Mercado Pago manda um "x-signature" com HMAC-SHA256 documentado
//     em https://www.mercadopago.com.br/developers, Efí usa mTLS/HMAC próprio).
//   - A prática mais segura de todas: ao receber a notificação, não confie no
//     corpo que veio no POST. Use o ID que ele te deu para consultar de volta
//     a API do provedor ("qual é o status desse pagamento?") e só credite
//     moedas com base na resposta dessa consulta — não com base no que
//     alguém mandou pro seu webhook (que pode ser forjado).
// ============================================================================
router.post("/webhook", express.json(), (req, res) => {
  const assinaturaRecebida = req.headers["x-provider-signature"];
  const segredo = process.env.PIX_PROVIDER_WEBHOOK_SECRET;

  if (!segredo) {
    // Sem provedor real configurado ainda: recusa por padrão.
    // (Evita deixar um endpoint de credito de moedas totalmente aberto.)
    return res.status(501).json({
      erro: "Nenhum provedor Pix configurado. Configure PIX_PROVIDER_WEBHOOK_SECRET.",
    });
  }

  const corpoBruto = JSON.stringify(req.body);
  const assinaturaEsperada = crypto.createHmac("sha256", segredo).update(corpoBruto).digest("hex");

  const valido =
    assinaturaRecebida &&
    crypto.timingSafeEqual(Buffer.from(assinaturaRecebida), Buffer.from(assinaturaEsperada));

  if (!valido) {
    return res.status(401).json({ erro: "Assinatura inválida." });
  }

  const { txid } = req.body;
  const resultado = creditarCobranca(txid);

  if (!resultado.ok) return res.status(404).json({ erro: resultado.motivo });
  res.json({ recebido: true });
});

// ============================================================================
// Endpoint de DESENVOLVIMENTO apenas. Simula o webhook chegando, sem exigir
// assinatura, só para você testar o fluxo completo (cadastro -> pix -> moedas)
// enquanto ainda não tem um provedor real conectado.
//
// ISSO PRECISA SER REMOVIDO (ou ficar travado como está abaixo) antes de
// colocar o site no ar de verdade — do contrário, qualquer pessoa poderia
// chamar essa rota e ganhar moedas de graça.
// ============================================================================
if (process.env.NODE_ENV !== "production") {
  router.post("/dev/simular/:txid", (req, res) => {
    const resultado = creditarCobranca(req.params.txid);
    if (!resultado.ok) return res.status(404).json({ erro: resultado.motivo });
    res.json({ simulado: true, ...resultado });
  });
}

module.exports = router;
