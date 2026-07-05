// Gera o "copia e cola" do Pix no padrao EMV/BR Code do Banco Central,
// com a chave e o valor exato ja embutidos (campo 54).
// Mesma logica usada no front-end, centralizada aqui para o backend
// ser a unica fonte de verdade sobre valores cobrados.

function tlv(id, value) {
  const len = String(value.length).padStart(2, "0");
  return id + len + value;
}

// CRC16-CCITT (poli 0x1021), exigido pelo padrao do Banco Central.
function crc16(payload) {
  let crc = 0xffff;
  for (let i = 0; i < payload.length; i++) {
    crc ^= payload.charCodeAt(i) << 8;
    for (let b = 0; b < 8; b++) {
      crc = crc & 0x8000 ? ((crc << 1) ^ 0x1021) & 0xffff : (crc << 1) & 0xffff;
    }
  }
  return crc.toString(16).toUpperCase().padStart(4, "0");
}

function buildPixPayload({ chave, valor, nome, cidade, txid }) {
  const merchantAccount = tlv("00", "br.gov.bcb.pix") + tlv("01", chave);
  const addData = tlv("05", String(txid || "***").substring(0, 25));

  let payload =
    tlv("00", "01") +
    tlv("26", merchantAccount) +
    tlv("52", "0000") +
    tlv("53", "986") +
    tlv("54", Number(valor).toFixed(2)) +
    tlv("58", "BR") +
    tlv("59", String(nome).substring(0, 25)) +
    tlv("60", String(cidade).substring(0, 15)) +
    tlv("62", addData) +
    "6304";

  return payload + crc16(payload);
}

module.exports = { buildPixPayload, crc16, tlv };
