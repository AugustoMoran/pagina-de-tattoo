export const DEFAULT_WHATSAPP_NUMBER = '5491137764237';
export const DEFAULT_STUDIO_ADDRESS = 'República Oriental del Uruguay 382, Morón';
export const WEB_CONTACT_LINE = 'Hola, me contacto desde la web de MDFK Tattoo.';

const PLACEHOLDER_NUMBERS = new Set(['5491100000000']);

export function resolveWhatsAppNumber(phone) {
  const digits = String(phone || '').replace(/\D/g, '');
  if (!digits || PLACEHOLDER_NUMBERS.has(digits)) {
    return String(import.meta.env.VITE_WHATSAPP_NUMBER || DEFAULT_WHATSAPP_NUMBER).replace(/\D/g, '');
  }
  return digits;
}

export function studioAddress(settings) {
  const value = settings?.direccion?.trim();
  return value || DEFAULT_STUDIO_ADDRESS;
}

export function mapsUrlFor(address = DEFAULT_STUDIO_ADDRESS) {
  return `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(`${address}, Buenos Aires, Argentina`)}`;
}

export function withWebContact(text) {
  let body = String(text || '').trim();
  if (!body) return WEB_CONTACT_LINE;
  if (/desde la web/i.test(body)) return body;
  body = body.replace(/^hola\s*[!,.]?\s*/i, '').trim();
  if (!body) return WEB_CONTACT_LINE;
  body = body.replace(/^([a-záéíóúüñ])/i, (char) => char.toUpperCase());
  return `${WEB_CONTACT_LINE}\n\n${body}`;
}

export function whatsappUrl(text, phone) {
  const number = resolveWhatsAppNumber(phone);
  return `https://wa.me/${number}?text=${encodeURIComponent(withWebContact(text))}`;
}

export function deliveryNote(tipoEntrega, address = DEFAULT_STUDIO_ADDRESS) {
  if (tipoEntrega === 'envio') {
    return 'Envío a domicilio: se coordina con el vendedor luego del pago. El envío se cotiza aparte y no está incluido en el total.';
  }
  if (tipoEntrega === 'retiro') {
    return `Retiro en el local: ${address}. Sin costo. El horario se coordina por WhatsApp.`;
  }
  return '';
}

export function deliveryShortLabel(tipoEntrega) {
  if (tipoEntrega === 'envio') return 'Envío a cotizar';
  if (tipoEntrega === 'retiro') return 'Retiro en local';
  return '';
}
