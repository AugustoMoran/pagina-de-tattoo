const mongoose = require('mongoose');

const orderItemSchema = new mongoose.Schema(
  {
    producto: { type: mongoose.Schema.Types.ObjectId, ref: 'Product', required: true },
    nombre: { type: String, required: true },
    precio: { type: Number, required: true },
    cantidad: { type: Number, required: true, min: 1 },
    imagen: { type: String, default: '' },
    talla: { type: String, required: false, default: null },
    medida: { type: String, required: false, default: null },
    color: { type: String, required: false, default: null },
    descripcion: { type: String, default: '' },
  },
  { _id: false }
);

const orderSchema = new mongoose.Schema(
  {
    codigo: { type: String, required: true, unique: true, uppercase: true },
    usuario: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
    // Guest data
    guestData: {
      nombre: { type: String, default: '' },
      apellido: { type: String, default: '' },
      email: { type: String, default: '' },
      telefono: { type: String, default: '' },
      direccion: { type: String, default: '' },
    },
    items: [orderItemSchema],
    subtotal: { type: Number, required: true },
    descuento: { type: Number, default: 0 },
    total: { type: Number, required: true },
    cupon: { type: String, default: null },
    pagoTransferencia: {
      alias: { type: String, default: '' },
      titular: { type: String, default: '' },
      cbu: { type: String, default: '' },
      porcentaje: { type: Number, default: 0 },
    },
    metodoPago: {
      type: String,
      enum: ['mercadopago', 'whatsapp', 'transferencia', 'pendiente'],
      default: 'pendiente',
    },
    tipoEntrega: {
      type: String,
      enum: ['retiro', 'envio'],
    },
    estadoPago: {
      type: String,
      enum: ['pendiente', 'aprobado', 'rechazado', 'reembolsado'],
      default: 'pendiente',
    },
    estadoEnvio: {
      type: String,
      enum: ['pendiente', 'preparando', 'enviado', 'entregado', 'cancelado'],
      default: 'pendiente',
    },
    mpPreferenceId: { type: String, default: null },
    mpPaymentId: { type: String, default: null },
    notificacionEnviada: { type: Boolean, default: false },
    codigoUsado: { type: Boolean, default: false },
    stockDeducido: { type: Boolean, default: false },
  },
  { timestamps: true }
);

module.exports = mongoose.model('Order', orderSchema);
