const Appointment = require('../models/Appointment');
const Artist = require('../models/Artist');
const Product = require('../models/Product');
const StudioSettings = require('../models/StudioSettings');
const mercadopagoService = require('../services/mercadopagoService');
const { deductAppointmentStock, restoreAppointmentStock } = require('../services/appointmentStock');
const { buildWhatsAppUrl } = require('../utils/studioContact');

const money = (n) => Number(n || 0).toLocaleString('es-AR');

const formatInsumos = (items) => {
  if (!items?.length) return 'Sin insumos adicionales';
  return items
    .map((item) => {
      let line = `• ${item.nombre} x${item.cantidad}`;
      if (item.talla) line += ` — Talle: ${item.talla}`;
      if (item.medida) line += ` — Medida: ${item.medida}`;
      if (item.color) line += ` — Color: ${item.color}`;
      line += ` — $${money(item.precio * item.cantidad)}`;
      return line;
    })
    .join('\n');
};

const buildWhatsAppMessage = (settings, appointment, fechaStr, nombreCliente, telefonoCliente) => {
  const insumos = formatInsumos(appointment.items);
  const total = money(appointment.total);
  let msg = (settings.mensajeTurnoWhatsApp || '')
    .replace(/\{\{codigo\}\}/g, appointment.codigo)
    .replace(/\{\{artista\}\}/g, appointment.artista?.nombre || '')
    .replace(/\{\{fecha\}\}/g, fechaStr)
    .replace(/\{\{senia\}\}/g, money(appointment.montoSenia))
    .replace(/\{\{nombre\}\}/g, nombreCliente)
    .replace(/\{\{telefono\}\}/g, telefonoCliente)
    .replace(/\{\{insumos\}\}/g, insumos)
    .replace(/\{\{total\}\}/g, total);

  if (!settings.mensajeTurnoWhatsApp?.includes('{{insumos}}') && appointment.items?.length) {
    msg += `\n\nInsumos:\n${insumos}`;
  }
  if (!settings.mensajeTurnoWhatsApp?.includes('{{total}}')) {
    msg += `\nTotal: $${total}`;
  }
  if (!/estudio/i.test(msg)) {
    msg += '\n\nQuedo atento para coordinar los detalles del turno con el estudio.';
  }
  return msg;
};

const resolveSuggestedItems = async (rawItems) => {
  if (!Array.isArray(rawItems) || rawItems.length === 0) return [];
  const resolved = [];
  for (const raw of rawItems) {
    const qty = Math.max(1, parseInt(raw.cantidad, 10) || 1);
    const product = await Product.findOne({
      _id: raw.producto,
      isActive: true,
      deletedAt: null,
      sugerirEnTurno: true,
    });
    if (!product) {
      const err = new Error('Uno de los insumos sugeridos ya no está disponible.');
      err.statusCode = 400;
      throw err;
    }
    if (product.stock < qty) {
      const err = new Error(`No hay stock suficiente de ${product.nombre}.`);
      err.statusCode = 400;
      throw err;
    }

    const attrs = product.atributos || {};
    let talla = '';
    let medida = '';
    let color = '';
    if (attrs.usaTallas) {
      talla = String(raw.talla || '');
      if (!(product.tallas?.habilitadas || []).includes(talla)) {
        const err = new Error(`Elegí un talle de ${product.nombre}.`);
        err.statusCode = 400;
        throw err;
      }
    }
    if (attrs.usaMedidas) {
      medida = String(raw.medida || '');
      if (!(product.medidas?.habilitadas || []).includes(medida)) {
        const err = new Error(`Elegí la medida de ${product.nombre}.`);
        err.statusCode = 400;
        throw err;
      }
    }
    if (attrs.usaColores) {
      color = String(raw.color || '');
      const enabled = (product.colores || []).filter((c) => c.habilitado !== false);
      if (!enabled.some((c) => c.nombre === color)) {
        const err = new Error(`Elegí un color de ${product.nombre}.`);
        err.statusCode = 400;
        throw err;
      }
    }

    resolved.push({
      producto: product._id,
      nombre: product.nombre,
      precio: Number(product.precioOferta || product.precio),
      cantidad: qty,
      talla,
      medida,
      color,
      imagen: product.imagenes?.[0]?.url || '',
    });
  }
  return resolved;
};

const createAppointment = async (req, res, next) => {
  try {
    const {
      artistaId,
      fechaHora,
      nombreCliente,
      emailCliente,
      telefonoCliente,
      notas,
      metodoPago,
      items: rawItems,
    } = req.body;

    if (!artistaId || !fechaHora || !nombreCliente || !emailCliente || !telefonoCliente || !metodoPago) {
      return res.status(400).json({ message: 'Faltan datos obligatorios del turno.' });
    }

    const artist = await Artist.findById(artistaId);
    if (!artist || !artist.isActive) {
      return res.status(404).json({ message: 'Artista no encontrado.' });
    }

    const slotDate = new Date(fechaHora);
    const clash = await Appointment.findOne({
      artista: artistaId,
      fechaHora: slotDate,
      estado: { $in: ['solicitado', 'confirmado'] },
    });
    if (clash) {
      return res.status(409).json({ message: 'Ese horario ya no está disponible.' });
    }

    const settings = await StudioSettings.getSettings();
    const items = await resolveSuggestedItems(rawItems);
    const totalInsumos = items.reduce((sum, item) => sum + item.precio * item.cantidad, 0);
    const montoSenia = Number(settings.montoSenia) || 0;
    const appointment = await Appointment.create({
      artista: artistaId,
      fechaHora: slotDate,
      nombreCliente,
      emailCliente,
      telefonoCliente,
      notas: notas || '',
      metodoPago,
      montoSenia,
      items,
      totalInsumos,
      total: montoSenia + totalInsumos,
      usuario: req.user?._id || null,
      estado: 'solicitado',
      estadoPago: 'pendiente',
    });

    await appointment.populate('artista', 'nombre');

    let mpData = null;
    if (metodoPago === 'mercadopago') {
      if (!process.env.MP_ACCESS_TOKEN) {
        return res.status(400).json({
          message: 'Mercado Pago no está configurado. Usá WhatsApp para la seña o cargá MP_ACCESS_TOKEN.',
        });
      }
      try {
        const pref = await mercadopagoService.createSeniaPreference(appointment);
        mpData = { preferenceId: pref.id, initPoint: pref.init_point };
        appointment.mpPreferenceId = pref.id;
        await appointment.save();
      } catch (mpErr) {
        return res.status(502).json({
          message: 'No se pudo crear el pago de seña en Mercado Pago. Probá por WhatsApp.',
          detail: mpErr.message,
        });
      }
    }

    const waNumber = settings.whatsappNumero || process.env.WHATSAPP_NUMBER;
    const fechaStr = slotDate.toLocaleString('es-AR', {
      dateStyle: 'full',
      timeStyle: 'short',
    });
    const msg = buildWhatsAppMessage(settings, appointment, fechaStr, nombreCliente, telefonoCliente);

    const whatsappUrl = buildWhatsAppUrl(waNumber, msg);

    res.status(201).json({
      appointment,
      mpData,
      whatsappUrl,
    });
  } catch (error) {
    next(error);
  }
};

const getMyAppointments = async (req, res, next) => {
  try {
    const filter = req.user
      ? { $or: [{ usuario: req.user._id }, { emailCliente: req.user.email }] }
      : { emailCliente: req.query.email };
    if (!req.user && !req.query.email) {
      return res.status(400).json({ message: 'Email requerido.' });
    }
    const list = await Appointment.find(filter)
      .populate('artista', 'nombre foto')
      .sort({ fechaHora: -1 });
    res.json(list);
  } catch (error) {
    next(error);
  }
};

const getAllAppointments = async (req, res, next) => {
  try {
    const { page = 1, limit = 30, estado, artista } = req.query;
    const filter = {};
    if (estado) filter.estado = estado;
    if (artista) filter.artista = artista;

    const skip = (Number(page) - 1) * Number(limit);
    const [appointments, total] = await Promise.all([
      Appointment.find(filter)
        .populate('artista', 'nombre')
        .sort({ fechaHora: -1 })
        .skip(skip)
        .limit(Number(limit)),
      Appointment.countDocuments(filter),
    ]);
    res.json({ appointments, total, page: Number(page), pages: Math.ceil(total / Number(limit)) });
  } catch (error) {
    next(error);
  }
};

const getAppointmentByCode = async (req, res, next) => {
  try {
    const appointment = await Appointment.findOne({ codigo: String(req.params.codigo || '').toUpperCase() })
      .populate('artista', 'nombre');
    if (!appointment) return res.status(404).json({ message: 'Turno no encontrado.' });
    res.json(appointment);
  } catch (error) {
    next(error);
  }
};

const updateAppointment = async (req, res, next) => {
  try {
    const appointment = await Appointment.findById(req.params.id);
    if (!appointment) return res.status(404).json({ message: 'Turno no encontrado.' });
    const prevPago = appointment.estadoPago;
    const allowed = ['estado', 'estadoPago', 'notas', 'fechaHora', 'artista'];
    for (const key of allowed) {
      if (req.body[key] !== undefined) appointment[key] = req.body[key];
    }
    if (appointment.estadoPago === 'aprobado' && prevPago !== 'aprobado') {
      await deductAppointmentStock(appointment);
    }
    if (prevPago === 'aprobado' && appointment.estadoPago !== 'aprobado') {
      await restoreAppointmentStock(appointment);
    }
    await appointment.save();
    await appointment.populate('artista', 'nombre');
    res.json(appointment);
  } catch (error) {
    next(error);
  }
};

/** Release slot so it becomes available again */
const releaseAppointment = async (req, res, next) => {
  try {
    const appointment = await Appointment.findById(req.params.id);
    if (!appointment) return res.status(404).json({ message: 'Turno no encontrado.' });
    await restoreAppointmentStock(appointment);
    appointment.estado = 'liberado';
    appointment.estadoPago = 'liberado';
    await appointment.save();
    await appointment.populate('artista', 'nombre');
    res.json(appointment);
  } catch (error) {
    next(error);
  }
};

const confirmAppointment = async (req, res, next) => {
  try {
    const appointment = await Appointment.findById(req.params.id);
    if (!appointment) return res.status(404).json({ message: 'Turno no encontrado.' });
    appointment.estado = 'confirmado';
    appointment.estadoPago = 'aprobado';
    await deductAppointmentStock(appointment);
    await appointment.save();
    await appointment.populate('artista', 'nombre');
    res.json(appointment);
  } catch (error) {
    next(error);
  }
};

module.exports = {
  createAppointment,
  getMyAppointments,
  getAllAppointments,
  getAppointmentByCode,
  updateAppointment,
  releaseAppointment,
  confirmAppointment,
};
