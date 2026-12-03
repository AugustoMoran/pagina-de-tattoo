const mongoose = require('mongoose');
const { DEFAULT_STUDIO_ADDRESS } = require('../utils/studioContact');

const studioSettingsSchema = new mongoose.Schema(
  {
    key: { type: String, default: 'default', unique: true },
    montoSenia: { type: Number, default: 10000, min: 0 },
    mensajeTurnoWhatsApp: {
      type: String,
      default:
        'Hola, quiero reservar un turno en MDFK Tattoo.\nCódigo: {{codigo}}\nArtista: {{artista}}\nFecha: {{fecha}}\nSeña: ${{senia}}\n{{insumos}}\nTotal: ${{total}}\nNombre: {{nombre}}\nTel: {{telefono}}\n\nQuedo atento para coordinar los detalles del turno con el estudio.',
    },
    whatsappNumero: { type: String, default: '5491137764237' },
    instagram: { type: String, default: 'https://instagram.com/mdfk.tattoo' },
    direccion: { type: String, default: DEFAULT_STUDIO_ADDRESS },
    transferenciaActiva: { type: Boolean, default: false },
    transferenciaAlias: { type: String, default: '', trim: true },
    transferenciaTitular: { type: String, default: '', trim: true },
    transferenciaCbu: { type: String, default: '', trim: true },
    transferenciaDescuento: { type: Number, default: 0, min: 0, max: 100 },
    nombreEstudio: { type: String, default: 'MDFK Tattoo' },
    heroImagen: { type: String, default: '' },
    heroImagenPublicId: { type: String, default: '' },
  },
  { timestamps: true }
);

studioSettingsSchema.statics.getSettings = async function () {
  let doc = await this.findOne({ key: 'default' });
  if (!doc) {
    doc = await this.create({ key: 'default' });
  }
  if (!doc.direccion?.trim()) {
    doc.direccion = DEFAULT_STUDIO_ADDRESS;
    await doc.save();
  }
  return doc;
};

module.exports = mongoose.model('StudioSettings', studioSettingsSchema);
