const Product = require('../models/Product');

const deductAppointmentStock = async (appointment) => {
  if (!appointment || appointment.stockDeducido) return appointment;
  for (const item of appointment.items || []) {
    if (!item.producto || !item.cantidad) continue;
    await Product.findByIdAndUpdate(item.producto, {
      $inc: { stock: -item.cantidad, vendidos: item.cantidad },
    });
  }
  appointment.stockDeducido = true;
  return appointment;
};

const restoreAppointmentStock = async (appointment) => {
  if (!appointment || !appointment.stockDeducido) return appointment;
  for (const item of appointment.items || []) {
    if (!item.producto || !item.cantidad) continue;
    await Product.findByIdAndUpdate(item.producto, {
      $inc: { stock: item.cantidad, vendidos: -item.cantidad },
    });
  }
  appointment.stockDeducido = false;
  return appointment;
};

module.exports = { deductAppointmentStock, restoreAppointmentStock };
