const Cart = require('../models/Cart');
const Product = require('../models/Product');
const { normalizeSelection } = require('../utils/variantSelection');

const sameLine = (item, productoId, talla, color, medida) =>
  item.producto.toString() === String(productoId)
  && (item.talla || null) === (talla || null)
  && (item.color || null) === (color || null)
  && (item.medida || null) === (medida || null);

const getCart = async (userId) => {
  const cart = await Cart.findOne({ usuario: userId }).populate({
    path: 'items.producto',
    select: 'nombre precio precioOferta imagenes colores atributos tallas medidas stock isActive',
  });
  return cart || { items: [] };
};

const syncCart = async (userId, items) => {
  let cart = await Cart.findOne({ usuario: userId });
  if (!cart) {
    cart = new Cart({ usuario: userId, items: [] });
  }

  cart.items = [];
  for (const item of items) {
    const product = await Product.findOne({ _id: item.producto, isActive: true });
    if (!product) continue;
    let selection;
    try {
      selection = normalizeSelection(product, item);
    } catch {
      continue;
    }
    cart.items.push({
      producto: item.producto,
      cantidad: Math.min(item.cantidad, product.stock),
      talla: selection.talla,
      medida: selection.medida,
      color: selection.color,
    });
  }

  await cart.save();
  return getCart(userId);
};

const addToCart = async (userId, productoId, cantidad = 1, talla, color, medida) => {
  const product = await Product.findOne({ _id: productoId, isActive: true });
  if (!product) throw Object.assign(new Error('Producto no encontrado.'), { statusCode: 404 });

  const selection = normalizeSelection(product, { talla, color, medida });

  let cart = await Cart.findOne({ usuario: userId });
  if (!cart) cart = new Cart({ usuario: userId, items: [] });

  const existing = cart.items.find((i) =>
    sameLine(i, productoId, selection.talla, selection.color, selection.medida)
  );

  if (existing) {
    existing.cantidad = Math.min(existing.cantidad + cantidad, product.stock);
  } else {
    cart.items.push({
      producto: productoId,
      cantidad: Math.min(cantidad, product.stock),
      talla: selection.talla,
      medida: selection.medida,
      color: selection.color,
    });
  }

  await cart.save();
  return getCart(userId);
};

const updateCartItem = async (userId, productoId, cantidad, talla, color, medida) => {
  talla = talla || null;
  color = color || null;
  medida = medida || null;

  const cart = await Cart.findOne({ usuario: userId });
  if (!cart) throw Object.assign(new Error('Carrito no encontrado.'), { statusCode: 404 });

  const item = cart.items.find((i) => sameLine(i, productoId, talla, color, medida));
  if (!item) throw Object.assign(new Error('Item no encontrado.'), { statusCode: 404 });

  if (cantidad <= 0) {
    cart.items = cart.items.filter((i) => !sameLine(i, productoId, talla, color, medida));
  } else {
    item.cantidad = cantidad;
  }

  await cart.save();
  return getCart(userId);
};

const removeFromCart = async (userId, productoId, talla, color, medida) => {
  talla = talla || null;
  color = color || null;
  medida = medida || null;

  const cart = await Cart.findOne({ usuario: userId });
  if (!cart) return { items: [] };

  cart.items = cart.items.filter((i) => !sameLine(i, productoId, talla, color, medida));
  
  await cart.save();
  return getCart(userId);
};

const clearCart = async (userId) => {
  await Cart.findOneAndUpdate({ usuario: userId }, { items: [] });
};

module.exports = { getCart, syncCart, addToCart, updateCartItem, removeFromCart, clearCart };
