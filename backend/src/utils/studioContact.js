const DEFAULT_WHATSAPP_NUMBER = '5491137764237';
const DEFAULT_STUDIO_ADDRESS = 'República Oriental del Uruguay 382, Morón';
const WEB_CONTACT_LINE = 'Hola, me contacto desde la web de MDFK Tattoo.';
const PLACEHOLDER_NUMBERS = new Set(['5491100000000']);

function resolveWhatsAppNumber(phone) {
  const digits = String(phone || '').replace(/\D/g, '');
  if (!digits || PLACEHOLDER_NUMBERS.has(digits)) {
    return String(process.env.WHATSAPP_NUMBER || DEFAULT_WHATSAPP_NUMBER).replace(/\D/g, '');
  }
  return digits;
}

function withWebContact(text) {
  let body = String(text || '').trim();
  if (!body) return WEB_CONTACT_LINE;
  if (/desde la web/i.test(body)) return body;
  body = body.replace(/^hola\s*[!,.]?\s*/i, '').trim();
  if (!body) return WEB_CONTACT_LINE;
  body = body.replace(/^([a-záéíóúüñ])/i, (char) => char.toUpperCase());
  return `${WEB_CONTACT_LINE}\n\n${body}`;
}

function buildWhatsAppUrl(phone, text) {
  const number = resolveWhatsAppNumber(phone);
  return `https://wa.me/${number}?text=${encodeURIComponent(withWebContact(text))}`;
}

function deliveryNote(tipoEntrega, address = DEFAULT_STUDIO_ADDRESS) {
  if (tipoEntrega === 'envio') {
    return 'Envío a domicilio: se coordina con el vendedor luego del pago. El envío se cotiza aparte y no está incluido en el total.';
  }
  if (tipoEntrega === 'retiro') {
    return `Retiro en el local: ${address}. Sin costo. El horario se coordina por WhatsApp.`;
  }
  return '';
}

module.exports = {
  DEFAULT_WHATSAPP_NUMBER,
  DEFAULT_STUDIO_ADDRESS,
  WEB_CONTACT_LINE,
  resolveWhatsAppNumber,
  withWebContact,
  buildWhatsAppUrl,
  deliveryNote,
};
