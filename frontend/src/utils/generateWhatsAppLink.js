import { variantDescription } from './productMedia';
import { formatCurrency } from './formatCurrency';
import { deliveryNote, studioAddress, whatsappUrl } from './studioContact';

export const buildTransferReceiptMessage = ({ codigo, total, alias, titular, cbu, tipoEntrega, address }) => {
  const lines = [
    'Ya realicé la transferencia de mi pedido.',
    '',
    `Número de pedido: ${codigo}`,
    `Importe transferido: ${formatCurrency(total || 0)}`,
    `Alias: ${alias}`,
  ];
  if (titular) lines.push(`Titular: ${titular}`);
  if (cbu) lines.push(`CBU/CVU: ${cbu}`);
  if (tipoEntrega) lines.push('', deliveryNote(tipoEntrega, address));
  lines.push('', 'Adjunto el comprobante de la transferencia.');
  return lines.join('\n');
};

export const generateWhatsAppLink = (items, total, phone, options = {}) => {
  const itemsList = items
    .map((i) => {
      const price = i.producto?.precioOferta || i.producto?.precio || i.precio;
      const detail = variantDescription(i);
      let itemText = `• ${i.producto?.nombre || i.nombre} x${i.cantidad}`;
      if (detail) itemText += `\n  ${detail}`;
      itemText += `\n  $${(price * i.cantidad).toFixed(2)}`;
      return itemText;
    })
    .join('\n');

  const entrega = options.tipoEntrega
    ? `\n${deliveryNote(options.tipoEntrega, options.address || studioAddress())}\n`
    : '';

  const message = `🛍️ *Pedido MDFK Tattoo*\n\n${itemsList}\n\n*Total: $${Number(total).toLocaleString('es-AR')}*${entrega}\nQuiero coordinar este pedido.`;

  return whatsappUrl(message, phone);
};

export const generateOrderWhatsAppLink = (order, phone, address) => {
  const itemsList = (order.items || [])
    .map((item) => {
      const detail = variantDescription(item);
      return `• ${item.nombre} x${item.cantidad}${detail ? `\n  ${detail}` : ''}`;
    })
    .join('\n');

  const total = Number(order.total || 0).toLocaleString('es-AR');
  const entrega = order.tipoEntrega
    ? `\n${deliveryNote(order.tipoEntrega, address || studioAddress())}\n`
    : '';
  const message = `Hola, ya pagué por Mercado Pago.\n\n*Pedido ${order.codigo}*\n${itemsList}\n\n*Total: $${total}*${entrega}\nQuiero coordinar la entrega.`;

  return whatsappUrl(message, phone);
};

export const generateAppointmentWhatsAppLink = (appointment, phone) => {
  const fecha = appointment?.fechaHora
    ? new Date(appointment.fechaHora).toLocaleString('es-AR', { dateStyle: 'full', timeStyle: 'short' })
    : '';
  const insumos = (appointment?.items || [])
    .map((item) => {
      let line = `• ${item.nombre} x${item.cantidad}`;
      if (item.talla) line += ` — Talle: ${item.talla}`;
      if (item.medida) line += ` — Medida: ${item.medida}`;
      if (item.color) line += ` — Color: ${item.color}`;
      return line;
    })
    .join('\n');
  const total = Number(appointment?.total ?? appointment?.montoSenia ?? 0).toLocaleString('es-AR');
  const senia = Number(appointment?.montoSenia || 0).toLocaleString('es-AR');

  const message = `Hola, ya aboné la reserva por Mercado Pago.\n\n*Turno ${appointment?.codigo || ''}*\nArtista: ${appointment?.artista?.nombre || ''}\nFecha: ${fecha}\nSeña: $${senia}${
    insumos ? `\n\n*Insumos*\n${insumos}` : ''
  }\n\n*Total: $${total}*\n\nQuedo atento para coordinar los detalles del turno con el estudio.`;

  return whatsappUrl(message, phone);
};
