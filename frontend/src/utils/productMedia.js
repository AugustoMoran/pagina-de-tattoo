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

export const variantDescription = (item) => {
  const parts = [];
  if (item?.color) parts.push(`Color: ${item.color}`);
  if (item?.talla) parts.push(`Variante: ${item.talla}`);
  return item?.descripcion || parts.join(' · ');
};
