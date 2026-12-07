import { createSlice } from '@reduxjs/toolkit';
import { scheduleSyncToServer, hasCartExpired, touchCartSavedAt } from '../utils/progressSync';

const STORAGE_KEY = 'fa_cart';

// Flat 7-day window from the last change — clears itself on the next load
// once that's passed, regardless of whether an event date has been set.
const load = () => {
  if (hasCartExpired(STORAGE_KEY)) {
    try { localStorage.removeItem(STORAGE_KEY); } catch {}
    return [];
  }
  try { return JSON.parse(localStorage.getItem(STORAGE_KEY) || '[]'); }
  catch { return []; }
};
const save = (items) => {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(items));
  touchCartSavedAt(STORAGE_KEY);
  try { scheduleSyncToServer(localStorage.getItem('tendr_token')); } catch {}
};

const funActivitiesCartSlice = createSlice({
  name: 'funActivitiesCart',
  initialState: { items: load(), confirmed: false },
  reducers: {
    addActivity(state, action) {
      const { id, name, emoji, price, perUnit, unitLabel } = action.payload;
      const exists = state.items.find(i => i.id === id);
      if (!exists) {
        state.items.push({ id, name, emoji, price, perUnit: perUnit || false, unitLabel: unitLabel || '', form: null });
        save(state.items);
      }
    },
    removeActivity(state, action) {
      state.items = state.items.filter(i => i.id !== action.payload);
      save(state.items);
    },
    saveActivityForm(state, action) {
      const { id, form, totalPrice } = action.payload;
      const item = state.items.find(i => i.id === id);
      if (item) {
        item.form = form;
        item.totalPrice = totalPrice;
        save(state.items);
      }
    },
    clearFunCart(state) {
      state.items = [];
      state.confirmed = false;
      save([]);
    },
    setFunConfirmed(state, action) {
      state.confirmed = action.payload;
    },
  },
});

export const { addActivity, removeActivity, saveActivityForm, clearFunCart, setFunConfirmed } = funActivitiesCartSlice.actions;
export const selectFunCartItems = s => s.funActivitiesCart.items;
export const selectFunCartCount = s => s.funActivitiesCart.items.length;
export const selectFunCartTotal = s => s.funActivitiesCart.items.reduce((sum, i) => sum + (i.totalPrice || 0), 0);
export const selectFunConfirmed = s => s.funActivitiesCart.confirmed;
export default funActivitiesCartSlice.reducer;
