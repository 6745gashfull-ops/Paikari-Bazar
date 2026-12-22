'use client';

import { createContext, useCallback, useContext, useEffect, useMemo, useReducer, useState } from 'react';
import { cartReducer, getCartSummary } from '@/lib/commerce';

const STORAGE_KEY = 'paikari_bazar_cart_v1';
const CartContext = createContext(null);

export function CartProvider({ children }) {
  const [items, dispatch] = useReducer(cartReducer, []);
  const [isDrawerOpen, setDrawerOpen] = useState(false);
  const [hydrated, setHydrated] = useState(false);

  useEffect(() => {
    let hasStoredItems = false;
    try {
      const raw = window.localStorage.getItem(STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed) && parsed.length > 0) {
          hasStoredItems = true;
          dispatch({ type: 'HYDRATE', items: parsed });
        }
      }
    } catch {
      // Ignore storage errors
    } finally {
      setHydrated(true);
    }

    if (hasStoredItems) {
      let active = true;
      fetch('/api/products', { cache: 'no-store' })
        .then((res) => (res.ok ? res.json() : null))
        .then((data) => {
          if (active && Array.isArray(data?.products)) {
            dispatch({ type: 'SYNC_CATALOG', products: data.products });
          }
        })
        .catch(() => {
          // Ignore silent background sync errors
        });
      return () => {
        active = false;
      };
    }
  }, []);

  useEffect(() => {
    if (!hydrated) return;
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(items));
    } catch {
      // Ignore storage errors
    }
  }, [items, hydrated]);

  const syncCatalog = useCallback((products) => {
    if (Array.isArray(products) && products.length > 0) {
      dispatch({ type: 'SYNC_CATALOG', products });
    }
  }, []);

  const summary = useMemo(() => getCartSummary(items), [items]);

  const value = useMemo(
    () => ({
      items,
      hydrated,
      summary,
      isDrawerOpen,
      openDrawer: () => setDrawerOpen(true),
      closeDrawer: () => setDrawerOpen(false),
      addItem: (product, quantity = 1, openCart = false) => {
        dispatch({ type: 'ADD', product, quantity });
        if (openCart) setDrawerOpen(true);
      },
      setQuantity: (id, quantity) => dispatch({ type: 'SET_QTY', id, quantity }),
      removeItem: (id) => dispatch({ type: 'REMOVE', id }),
      clearCart: () => dispatch({ type: 'CLEAR' }),
      syncCatalog,
    }),
    [items, hydrated, summary, isDrawerOpen, syncCatalog]
  );

  return <CartContext.Provider value={value}>{children}</CartContext.Provider>;
}

export function useCart() {
  const ctx = useContext(CartContext);
  if (!ctx) {
    throw new Error('CartProvider পাওয়া যায়নি।');
  }
  return ctx;
}
