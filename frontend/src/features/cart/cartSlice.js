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

const initialState = {
  items: loadFromStorage(),
  isOpen: false,
};

const cartSlice = createSlice({
  name: 'cart',
  initialState,
  reducers: {
    addItem: (state, action) => {
      const { producto, cantidad = 1, talla, color } = action.payload;
      const productoId = producto._id || producto;
      const existing = state.items.find((i) => {
        const itemProductoId = i.producto._id || i.producto;
        return itemProductoId === productoId && i.talla === talla && i.color === color;
      });
      if (existing) {
        existing.cantidad += cantidad;
      } else {
        state.items.push({ producto, cantidad, talla, color });
      }
      saveToStorage(state.items);
    },
    removeItem: (state, action) => {
      const payload = action.payload || {};
      const productoId = payload.productoId || action.payload;
      const { talla, color } = payload;
      state.items = state.items.filter((i) => {
        const id = i.producto?._id || i.producto;
        if (id !== productoId) return true;
        if (talla === undefined && color === undefined) return false;
        return !(i.talla === talla && i.color === color);
      });
      saveToStorage(state.items);
    },
    updateQuantity: (state, action) => {
      const { productoId, cantidad, talla, color } = action.payload;
      const item = state.items.find((i) => {
        const id = i.producto?._id || i.producto;
        return id === productoId && i.talla === talla && i.color === color;
      });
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
