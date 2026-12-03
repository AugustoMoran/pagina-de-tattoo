const transporter = require('../config/mailer');
const StudioSettings = require('../models/StudioSettings');
const { DEFAULT_STUDIO_ADDRESS, deliveryNote } = require('./studioContact');

const esc = (value) => String(value || '')
  .replace(/&/g, '&amp;')
  .replace(/</g, '&lt;')
  .replace(/>/g, '&gt;');

const transferHtml = (order) => {
  const pago = order.pagoTransferencia;
  if (order.metodoPago !== 'transferencia' || !pago?.alias) return '';
  return `
    <p><strong>Transferencia pendiente de comprobante</strong></p>
    <p>Alias: <strong>${esc(pago.alias)}</strong></p>
    ${pago.titular ? `<p>Titular: ${esc(pago.titular)}</p>` : ''}
    ${pago.cbu ? `<p>CBU/CVU: ${esc(pago.cbu)}</p>` : ''}
    ${pago.porcentaje ? `<p>Descuento aplicado: ${esc(pago.porcentaje)}%</p>` : ''}
    <p>El pago queda pendiente hasta que envíes el comprobante por WhatsApp.</p>
  `;
};

const deliveryLineFor = async (order) => {
  if (order.tipoEntrega !== 'retiro' && order.tipoEntrega !== 'envio') return '';
  let address = DEFAULT_STUDIO_ADDRESS;
  try {
    const settings = await StudioSettings.getSettings();
    if (settings?.direccion?.trim()) address = settings.direccion.trim();
  } catch (_) {
    /* usa la dirección por defecto */
  }
  return deliveryNote(order.tipoEntrega, address);
};

const formatOrderItems = (items) => {
  return items
    .map((i) => {
      const detail = i.descripcion
        || [i.color && `Color: ${i.color}`, i.talla && `Talle: ${i.talla}`, i.medida && `Medida: ${i.medida}`].filter(Boolean).join(' · ');
      return `- ${i.nombre} x${i.cantidad}${detail ? ` (${detail})` : ''} = $${(i.precio * i.cantidad).toFixed(2)}`;
    })
    .join('\n');
};

const sendOrderConfirmationToUser = async (email, order) => {
  const itemsText = formatOrderItems(order.items);
  const userName = order.usuario 
    ? `${order.usuario.nombre} ${order.usuario.apellido}`
    : `${order.guestData.nombre} ${order.guestData.apellido}`;
  
  const estadoPagoLabel = {
    'aprobado': '✅ Pagado',
    'pendiente': '⏳ Pago pendiente',
    'rechazado': '❌ Pago rechazado',
    'reembolsado': '💰 Reembolsado'
  }[order.estadoPago] || order.estadoPago;
  const entrega = await deliveryLineFor(order);
  
  await transporter.sendMail({
    from: `"Tienda Online" <${process.env.EMAIL_FROM}>`,
    to: email,
    subject: order.metodoPago === 'transferencia'
      ? `Pedido #${order.codigo} — transferencia pendiente`
      : `✅ Confirmación de pedido #${order.codigo}`,
    html: `
      <div style="font-family:Arial,sans-serif;max-width:600px;margin:0 auto">
        <h2 style="color:#2563eb">¡Gracias por tu compra, ${userName}!</h2>
        <p>Tu código de pedido es: <strong style="font-size:20px;color:#1e40af">${order.codigo}</strong></p>
        <h3>Detalle de tu pedido:</h3>
        <pre style="background:#f1f5f9;padding:12px;border-radius:8px">${itemsText}</pre>
        <p><strong>Total: $${order.total.toFixed(2)}</strong></p>
        <p>Estado de pago: <strong>${estadoPagoLabel}</strong></p>
        <p>Método de pago: <strong>${order.metodoPago}</strong></p>
        ${transferHtml(order)}
        ${entrega ? `<p><strong>Entrega:</strong> ${entrega}</p>` : ''}
        <p style="color:#64748b;font-size:12px;margin-top:20px">Guardá este código para rastrear tu pedido.</p>
      </div>
    `,
  });
};

const sendOrderNotificationToAdmin = async (order) => {
  const itemsText = formatOrderItems(order.items);
  const recipientName = order.usuario
    ? `${order.usuario.nombre} ${order.usuario.apellido}`
    : `${order.guestData.nombre} ${order.guestData.apellido}`;
  const recipientEmail = order.usuario ? order.usuario.email : order.guestData.email;
  const recipientPhone = order.usuario ? order.usuario.telefono : order.guestData.telefono;
  const recipientAddress = order.usuario ? order.usuario.direccion : order.guestData?.direccion;
  const entrega = await deliveryLineFor(order);

  await transporter.sendMail({
    from: `"Sistema Tienda" <${process.env.EMAIL_FROM}>`,
    to: process.env.ADMIN_EMAIL,
    subject: `🛒 Nueva orden #${order.codigo}`,
    html: `
      <div style="font-family:Arial,sans-serif;max-width:600px;margin:0 auto">
        <h2 style="color:#dc2626">Nueva orden recibida</h2>
        <p><strong>Código:</strong> ${order.codigo}</p>
        <p><strong>Cliente:</strong> ${recipientName}</p>
        <p><strong>Email:</strong> ${recipientEmail}</p>
        <p><strong>Teléfono:</strong> ${recipientPhone || 'No proporcionado'}</p>
        ${recipientAddress ? `<p><strong>Dirección del cliente:</strong> ${recipientAddress}</p>` : ''}
        ${entrega ? `<p><strong>Entrega:</strong> ${entrega}</p>` : ''}
        <p><strong>Pago:</strong> ${order.metodoPago} - ${order.estadoPago}</p>
        ${transferHtml(order)}
        <h3>Productos:</h3>
        <pre style="background:#f1f5f9;padding:12px;border-radius:8px">${itemsText}</pre>
        <p><strong>Total: $${order.total.toFixed(2)}</strong></p>
      </div>
    `,
  });
};

const sendShippingCodeEmail = async (email, order) => {
  await transporter.sendMail({
    from: `"Tienda Online" <${process.env.EMAIL_FROM}>`,
    to: email,
    subject: `🚚 Tu pedido #${order.codigo} fue enviado`,
    html: `
      <div style="font-family:Arial,sans-serif;max-width:600px;margin:0 auto">
        <h2 style="color:#16a34a">¡Tu pedido está en camino!</h2>
        <p>Tu código de seguimiento: <strong style="font-size:20px;color:#15803d">${order.codigo}</strong></p>
        <p>Estado: <strong>Enviado</strong></p>
        <p>Te notificaremos cuando sea entregado.</p>
      </div>
    `,
  });
};

module.exports = {
  sendOrderConfirmationToUser,
  sendOrderNotificationToAdmin,
  sendShippingCodeEmail,
};
