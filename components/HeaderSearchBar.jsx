'use client';

import { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { Loader2, Search, X } from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import { ProductVisual } from './ProductVisual';
import { EASE_EDITORIAL, SPRING_SNAPPY } from './MotionPrimitives';
import { formatCurrency, toBanglaDigits } from '@/lib/commerce';

export function HeaderSearchBar({ currency = '৳' }) {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState('');
  const [results, setResults] = useState([]);
  const [loading, setLoading] = useState(false);
  const [searched, setSearched] = useState(false);
  const containerRef = useRef(null);
  const inputRef = useRef(null);

  useEffect(() => {
    if (open) {
      requestAnimationFrame(() => inputRef.current?.focus());
    }
  }, [open]);

  useEffect(() => {
    if (!open) return;

    function handleKeyDown(e) {
      if (e.key === 'Escape') {
        setOpen(false);
      }
    }
    function handleOutsideClick(e) {
      if (containerRef.current && !containerRef.current.contains(e.target)) {
        setOpen(false);
      }
    }
    document.addEventListener('keydown', handleKeyDown);
    document.addEventListener('mousedown', handleOutsideClick);
    return () => {
      document.removeEventListener('keydown', handleKeyDown);
      document.removeEventListener('mousedown', handleOutsideClick);
    };
  }, [open]);

  useEffect(() => {
    if (!open) return;
    const trimmed = query.trim();
    if (trimmed.length < 1) {
      return;
    }

    const controller = new AbortController();
    const timer = setTimeout(async () => {
      setLoading(true);
      try {
        const res = await fetch(
          `/api/products?search=${encodeURIComponent(trimmed)}&sort=featured`,
          { signal: controller.signal }
        );
        if (!res.ok) throw new Error('Search failed');
        const data = await res.json();
        setResults(Array.isArray(data.products) ? data.products.slice(0, 8) : []);
        setSearched(true);
      } catch (err) {
        if (err?.name !== 'AbortError') {
          setResults([]);
          setSearched(true);
        }
      } finally {
        setLoading(false);
      }
    }, 220);

    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [open, query]);

  function handleClose() {
    setOpen(false);
    setQuery('');
    setResults([]);
    setSearched(false);
  }

  return (
    <div className="header-search-wrap" ref={containerRef}>
      <motion.button
        type="button"
        className={`header-icon-btn ${open ? 'is-active' : ''}`}
        aria-label={open ? 'পণ্য অনুসন্ধান বন্ধ করুন' : 'পণ্য খুঁজুন'}
        aria-expanded={open}
        whileTap={{ scale: 0.92 }}
        transition={SPRING_SNAPPY}
        onClick={() => (open ? handleClose() : setOpen(true))}
      >
        {open ? <X size={16} aria-hidden="true" /> : <Search size={16} aria-hidden="true" />}
      </motion.button>

      <AnimatePresence>
        {open && (
          <motion.div
            className="header-search-panel"
            role="dialog"
            aria-label="পণ্য অনুসন্ধান"
            initial={{ opacity: 0, y: -8, scale: 0.98 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -6, scale: 0.98 }}
            transition={{ duration: 0.2, ease: EASE_EDITORIAL }}
          >
            <div className="header-search-input-row">
            <Search size={15} className="header-search-leading" aria-hidden="true" />
            <input
              ref={inputRef}
              type="search"
              className="header-search-input"
              value={query}
              onChange={(e) => {
                const next = e.target.value;
                setQuery(next);
                if (next.trim().length === 0) {
                  setResults([]);
                  setSearched(false);
                  setLoading(false);
                }
              }}
              placeholder="বাংলা বা ইংরেজিতে পণ্য, কোড বা ক্যাটাগরি লিখুন..."
              aria-label="বাংলা বা ইংরেজিতে পণ্য, কোড বা ক্যাটাগরি লিখুন"
            />
            {query && (
              <button
                type="button"
                className="header-search-clear"
                aria-label="অনুসন্ধান মুছুন"
                onClick={() => {
                  setQuery('');
                  setResults([]);
                  setSearched(false);
                  inputRef.current?.focus();
                }}
              >
                <X size={14} aria-hidden="true" />
              </button>
            )}
          </div>

          <div className="header-search-results">
            {loading && (
              <div className="header-search-state">
                <Loader2 size={15} className="spin-icon" aria-hidden="true" />
                <span>পণ্য খোঁজা হচ্ছে...</span>
              </div>
            )}

            {!loading && query.trim().length === 0 && (
              <p className="header-search-hint">
                যেমন: ল্যাম্প, ফুলদানি অথবা Table Lamp, Vase লিখে খুঁজুন।
              </p>
            )}

            {!loading && searched && results.length === 0 && (
              <p className="header-search-hint">
                &ldquo;{query.trim()}&rdquo; নামে কোনো পণ্য পাওয়া যায়নি।
              </p>
            )}

            {!loading && results.length > 0 && (
              <>
                <p className="header-search-count tabular">
                  পাওয়া গেছে {toBanglaDigits(results.length)}টি পণ্য
                </p>
                <ul className="header-search-list">
                  {results.map((product, idx) => (
                    <motion.li
                      key={product.id}
                      initial={{ opacity: 0, y: 6 }}
                      animate={{ opacity: 1, y: 0 }}
                      transition={{ delay: idx * 0.03, duration: 0.2, ease: EASE_EDITORIAL }}
                    >
                      <Link
                        href={`/products/${encodeURIComponent(String(product.slug || product.id))}`}
                        className="header-search-item"
                        onClick={handleClose}
                      >
                        <div className="header-search-thumb">
                          <ProductVisual product={product} compact sizes="52px" />
                        </div>
                        <div className="header-search-meta">
                          <span className="header-search-name">{product.name}</span>
                          <span className="header-search-sub">
                            {product.category_name || product.sku}
                          </span>
                        </div>
                        <span className="header-search-price tabular">
                          {formatCurrency(product.price, currency)}
                        </span>
                      </Link>
                    </motion.li>
                  ))}
                </ul>
              </>
            )}
          </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
