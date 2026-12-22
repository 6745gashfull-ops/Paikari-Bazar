'use client';

import { Minus, Plus, ShoppingBag } from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import { useCart } from './CartContext';
import { SPRING_SNAPPY } from './MotionPrimitives';
import { toBanglaDigits } from '@/lib/commerce';

export function ProductCartControl({
  product,
  addLabel = 'ব্যাগে নিন',
  mobileAddLabel = 'ব্যাগে',
}) {
  const { items, addItem, setQuantity } = useCart();
  const maxStock = Math.max(0, Number(product?.stock) || 0);
  const outOfStock = maxStock === 0;

  const cartItem = items.find((i) => Number(i.id) === Number(product?.id));
  const qty = cartItem ? Number(cartItem.quantity) || 0 : 0;

  if (outOfStock) {
    return (
      <button type="button" className="btn btn-sm btn-outline product-add-btn" disabled>
        <ShoppingBag size={15} aria-hidden="true" />
        <span>স্টক শেষ</span>
      </button>
    );
  }

  const sameLabel = addLabel === mobileAddLabel;

  return (
    <AnimatePresence mode="wait" initial={false}>
      {qty > 0 ? (
        <motion.div
          key="stepper"
          className="card-qty-stepper"
          role="group"
          aria-label={`${product.name} এর ব্যাগ পরিমাণ`}
          initial={{ opacity: 0, scale: 0.96 }}
          animate={{ opacity: 1, scale: 1 }}
          exit={{ opacity: 0, scale: 0.96 }}
          transition={SPRING_SNAPPY}
        >
          <motion.button
            type="button"
            className="card-qty-btn"
            whileTap={{ scale: 0.88 }}
            onClick={() => setQuantity(product.id, qty - 1)}
            aria-label={`${product.name} এর পরিমাণ কমান`}
          >
            <Minus size={16} aria-hidden="true" />
          </motion.button>
          <motion.span
            key={qty}
            className="card-qty-value tabular"
            initial={{ scale: 1.2, y: -1 }}
            animate={{ scale: 1, y: 0 }}
            transition={SPRING_SNAPPY}
          >
            {toBanglaDigits(qty)}
          </motion.span>
          <motion.button
            type="button"
            className="card-qty-btn"
            whileTap={{ scale: 0.88 }}
            disabled={qty >= maxStock}
            onClick={() => setQuantity(product.id, qty + 1)}
            aria-label={`${product.name} এর পরিমাণ বাড়ান`}
          >
            <Plus size={16} aria-hidden="true" />
          </motion.button>
        </motion.div>
      ) : (
        <motion.button
          key="add"
          type="button"
          className="btn btn-sm btn-outline product-add-btn"
          initial={{ opacity: 0, scale: 0.96 }}
          animate={{ opacity: 1, scale: 1 }}
          exit={{ opacity: 0, scale: 0.96 }}
          whileTap={{ scale: 0.97 }}
          transition={SPRING_SNAPPY}
          onClick={() => addItem(product, 1, false)}
        >
          <ShoppingBag size={15} aria-hidden="true" />
          {sameLabel ? (
            <span>{addLabel}</span>
          ) : (
            <>
              <span className="label-desktop">{addLabel}</span>
              <span className="label-mobile">{mobileAddLabel}</span>
            </>
          )}
        </motion.button>
      )}
    </AnimatePresence>
  );
}
