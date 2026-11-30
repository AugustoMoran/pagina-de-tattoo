const normalizeSelection = (product, input = {}) => {
  const tallas = product.tallas?.habilitadas || [];
  const medidas = product.medidas?.habilitadas || [];
  const unidad = (product.medidas?.unidad || '').trim();
  const etiqueta = (product.medidas?.etiqueta || 'Medida').trim() || 'Medida';
  const colores = (product.colores || []).filter((c) => c.habilitado !== false);

  let talla = input.talla ? String(input.talla).trim() : '';
  let medida = input.medida ? String(input.medida).trim() : '';

  if (talla.includes(' / ') && !medida) {
    const [size, measure] = talla.split(' / ');
    talla = (size || '').trim();
    medida = (measure || '').trim();
  }

  if (!medida && talla && tallas.length === 0 && medidas.length > 0) {
    medida = talla;
    talla = '';
  }

  if (tallas.length) {
    if (!tallas.includes(talla)) {
      throw Object.assign(new Error(`Elegí un talle de ${product.nombre}.`), { statusCode: 400 });
    }
  } else {
    talla = '';
  }

  let medidaValor = '';
  if (medidas.length) {
    const found = medidas.find((value) => {
      const raw = String(value);
      return medida === raw || (unidad && (medida === `${raw}${unidad}` || medida === `${raw} ${unidad}`));
    });
    if (!found) {
      throw Object.assign(new Error(`Elegí ${etiqueta.toLowerCase()} de ${product.nombre}.`), { statusCode: 400 });
    }
    medidaValor = String(found);
  }

  let colorDoc = null;
  if (colores.length) {
    const color = input.color ? String(input.color).trim() : '';
    colorDoc = colores.find((c) => c.nombre === color || c.codigo === color) || null;
    if (!colorDoc) {
      throw Object.assign(new Error(`Elegí un color de ${product.nombre}.`), { statusCode: 400 });
    }
  }

  const medidaDisplay = medidaValor
    ? (unidad && !medidaValor.toLowerCase().endsWith(unidad.toLowerCase()) ? `${medidaValor}${unidad}` : medidaValor)
    : null;

  const parts = [];
  if (colorDoc?.nombre) parts.push(`Color: ${colorDoc.nombre}`);
  if (talla) parts.push(`Talle: ${talla}`);
  if (medidaDisplay) parts.push(`${etiqueta}: ${medidaDisplay}`);

  return {
    talla: talla || null,
    medida: medidaValor || null,
    medidaDisplay,
    color: colorDoc?.nombre || null,
    colorDoc,
    descripcion: parts.join(' · '),
  };
};

module.exports = { normalizeSelection };
