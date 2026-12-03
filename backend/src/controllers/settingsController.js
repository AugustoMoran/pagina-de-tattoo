const StudioSettings = require('../models/StudioSettings');

const getSettings = async (req, res, next) => {
  try {
    const settings = await StudioSettings.getSettings();
    res.json(settings);
  } catch (error) {
    next(error);
  }
};

const updateSettings = async (req, res, next) => {
  try {
    const allowed = [
      'montoSenia',
      'mensajeTurnoWhatsApp',
      'whatsappNumero',
      'instagram',
      'direccion',
      'nombreEstudio',
      'heroImagen',
      'heroImagenPublicId',
      'transferenciaActiva',
      'transferenciaAlias',
      'transferenciaTitular',
      'transferenciaCbu',
      'transferenciaDescuento',
    ];
    const updates = {};
    for (const key of allowed) {
      if (req.body[key] !== undefined) updates[key] = req.body[key];
    }
    if (updates.transferenciaDescuento !== undefined) {
      updates.transferenciaDescuento = Math.min(100, Math.max(0, Number(updates.transferenciaDescuento) || 0));
    }
    if (updates.transferenciaActiva === true) {
      const current = updates.transferenciaAlias !== undefined
        ? updates.transferenciaAlias
        : (await StudioSettings.getSettings()).transferenciaAlias;
      if (!String(current || '').trim()) {
        return res.status(400).json({ message: 'Cargá el alias para activar la transferencia.' });
      }
    }
    const settings = await StudioSettings.findOneAndUpdate(
      { key: 'default' },
      { $set: updates },
      { new: true, upsert: true }
    );
    res.json(settings);
  } catch (error) {
    next(error);
  }
};

module.exports = { getSettings, updateSettings };
