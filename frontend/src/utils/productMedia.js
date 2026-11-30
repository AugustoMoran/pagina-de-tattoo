export const catalogBase = (productOrLinea) => {
  const linea = typeof productOrLinea === 'string' ? productOrLinea : productOrLinea?.categoria?.linea;
  return linea === 'producto' ? '/productos' : '/insumos';
};

export const catalogItemPath = (product) => `${catalogBase(product)}/${product?._id || product?.id || ''}`;

export const colorByName = (product, colorName) => {
  if (!colorName) return null;
  return (product?.colores || []).find((c) => c.nombre === colorName) || null;
};

export const colorImageUrl = (product, colorName) => colorByName(product, colorName)?.imagen?.url || '';

export const productCover = (product, colorName) =>
  colorImageUrl(product, colorName) ||
  product?.imagenes?.[0]?.url ||
  (product?.colores || []).find((c) => c.habilitado !== false && c.imagen?.url)?.imagen?.url ||
  '';

const withUnit = (value, unidad) => {
  const raw = String(value);
  if (!unidad) return raw;
  return raw.toLowerCase().endsWith(String(unidad).toLowerCase()) ? raw : `${raw}${unidad}`;
};

export const variantDescription = (item) => {
  if (item?.descripcion) return item.descripcion;

  const parts = [];
  if (item?.color) parts.push(`Color: ${item.color}`);

  const talla = item?.talla ? String(item.talla) : '';
  if (talla.includes(' / ') && !item?.medida) {
    const [size, measure] = talla.split(' / ');
    if (size?.trim()) parts.push(`Talle: ${size.trim()}`);
    if (measure?.trim()) parts.push(`Medida: ${measure.trim()}`);
  } else if (talla) {
    parts.push(`Talle: ${talla}`);
  }

  if (item?.medida) {
    const etiqueta = item.producto?.medidas?.etiqueta || item.medidaEtiqueta || 'Medida';
    const unidad = item.producto?.medidas?.unidad || '';
    parts.push(`${etiqueta}: ${withUnit(item.medida, unidad)}`);
  }

  return parts.join(' · ');
};
