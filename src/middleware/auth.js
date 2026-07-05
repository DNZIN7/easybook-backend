const jwt = require("jsonwebtoken");

const JWT_SECRET = process.env.JWT_SECRET;

// Protege rotas: exige um token valido no cabecalho "Authorization: Bearer <token>".
function exigirLogin(req, res, next) {
  const header = req.headers.authorization || "";
  const [tipo, token] = header.split(" ");

  if (tipo !== "Bearer" || !token) {
    return res.status(401).json({ erro: "Faça login para continuar." });
  }

  try {
    const payload = jwt.verify(token, JWT_SECRET);
    req.userId = payload.userId;
    next();
  } catch (e) {
    return res.status(401).json({ erro: "Sessão inválida ou expirada. Faça login novamente." });
  }
}

function gerarToken(userId) {
  return jwt.sign({ userId }, JWT_SECRET, { expiresIn: "7d" });
}

module.exports = { exigirLogin, gerarToken };
