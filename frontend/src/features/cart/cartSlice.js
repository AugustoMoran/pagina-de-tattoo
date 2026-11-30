import { createSlice } from '@reduxjs/toolkit';

const loadFromStorage = () => {
  try {
    return JSON.parse(localStorage.getItem('guestCart') || '[]');
  } catch {
    return [];
  }
};

const saveToStorage = (items) => {
  localStorage.setItem('guestCart', JSON.stringify(items));
};

const sameLine = (item, productoId, talla, color, medida) => {
  const id = item.producto?._id || item.producto;
  return id === productoId
    && (item.talla || null) === (talla || null)
    && (item.color || null) === (color || null)
    && (item.medida || null) === (medida || null);
};

const initialState = {
  items: loadFromStorage(),
  isOpen: false,
};

const cartSlice = createSlice({
  name: 'cart',
  initialState,
  reducers: {
    addItem: (state, action) => {
      const { producto, cantidad = 1, talla, color, medida } = action.payload;
      const productoId = producto._id || producto;
      const existing = state.items.find((i) => sameLine(i, productoId, talla, color, medida));
      if (existing) {
        existing.cantidad += cantidad;
      } else {
        state.items.push({ producto, cantidad, talla: talla || null, color: color || null, medida: medida || null });
      }
      saveToStorage(state.items);
    },
    removeItem: (state, action) => {
      const payload = action.payload || {};
      const productoId = payload.productoId || action.payload;
      const { talla, color, medida } = payload;
      state.items = state.items.filter((i) => {
        const id = i.producto?._id || i.producto;
        if (id !== productoId) return true;
        if (talla === undefined && color === undefined && medida === undefined) return false;
        return !sameLine(i, productoId, talla, color, medida);
      });
      saveToStorage(state.items);
    },
    updateQuantity: (state, action) => {
      const { productoId, cantidad, talla, color, medida } = action.payload;
      const item = state.items.find((i) => sameLine(i, productoId, talla, color, medida));
      if (item) {
        if (cantidad <= 0) {
          state.items = state.items.filter((i) => i !== item);
        } else {
          item.cantidad = cantidad;
        }
      }
      saveToStorage(state.items);
    },
    clearGuestCart: (state) => {
      state.items = [];
      localStorage.removeItem('guestCart');
    },
    setItems: (state, action) => {
      state.items = action.payload;
      saveToStorage(state.items);
    },
    openCart: (state) => { state.isOpen = true; },
    closeCart: (state) => { state.isOpen = false; },
    toggleCart: (state) => { state.isOpen = !state.isOpen; },
  },
});

export const { addItem, removeItem, updateQuantity, clearGuestCart, setItems, openCart, closeCart, toggleCart } = cartSlice.actions;
export default cartSlice.reducer;

// Selectors
export const selectCartItems = (state) => state.cart.items;
export const selectCartIsOpen = (state) => state.cart.isOpen;
export const selectCartCount = (state) =>
  state.cart.items.reduce((sum, i) => sum + i.cantidad, 0);
export const selectCartTotal = (state) =>
  state.cart.items.reduce((sum, i) => {
    const price = i.producto?.precioOferta || i.producto?.precio || 0;
    return sum + price * i.cantidad;
  }, 0);
