'use client';

import { useMemo, useState } from 'react';
import { AlertTriangle, BarChart3 } from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import { EASE_EDITORIAL, SPRING_SNAPPY } from './MotionPrimitives';
import {
  buildSalesChartData,
  formatCurrency,
  toBanglaDigits,
} from '@/lib/commerce';

const RANGE_OPTIONS = [
  { key: '7d', label: '৭ দিন' },
  { key: '30d', label: '৩০ দিন' },
  { key: '90d', label: '৯০ দিন' },
  { key: 'all', label: 'সকল সময়' },
];

export function AdminOverviewInsights({
  salesOrders = [],
  lowStockProducts = [],
  lowStockThreshold = 5,
  currencySymbol = '৳',
  onManageProducts,
}) {
  const [range, setRange] = useState('30d');

  const chartData = useMemo(
    () => buildSalesChartData(salesOrders, range),
    [salesOrders, range]
  );

  return (
    <div className="overview-insights-grid">
      <section className="data-section" aria-labelledby="sales-chart-heading">
        <div className="data-section-header">
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
            <BarChart3 size={17} color="var(--accent)" aria-hidden="true" />
            <h2 id="sales-chart-heading" className="data-section-title">
              বিক্রয় বিশ্লেষণ
            </h2>
          </div>
          <div className="chart-range-tabs" role="tablist" aria-label="সময়সীমা নির্বাচন">
            {RANGE_OPTIONS.map((opt) => {
              const active = range === opt.key;
              return (
                <button
                  key={opt.key}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  className={`category-tab ${active ? 'is-active' : ''}`}
                  onClick={() => setRange(opt.key)}
                >
                  {active && (
                    <motion.span
                      layoutId="admin-chart-range"
                      className="category-tab-indicator"
                      transition={SPRING_SNAPPY}
                    />
                  )}
                  <span className="category-tab-label">{opt.label}</span>
                </button>
              );
            })}
          </div>
        </div>

        <div className="sales-chart-body">
          <div className="sales-chart-summary">
            <div>
              <span className="kpi-label">মোট বিক্রয়</span>
              <strong className="sales-stat-value tabular">
                {formatCurrency(chartData.revenue, currencySymbol)}
              </strong>
            </div>
            <div>
              <span className="kpi-label">সক্রিয় অর্ডার</span>
              <strong className="sales-stat-value tabular">
                {toBanglaDigits(chartData.orderCount)}টি
              </strong>
            </div>
            <div>
              <span className="kpi-label">গড় অর্ডার মূল্য</span>
              <strong className="sales-stat-value tabular">
                {formatCurrency(chartData.avgOrderValue, currencySymbol)}
              </strong>
            </div>
          </div>

          <AnimatePresence mode="wait">
            {chartData.series.length === 0 || chartData.maxRevenue === 0 ? (
              <motion.div
                key={`empty-${range}`}
                className="sales-chart-empty"
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                transition={{ duration: 0.2 }}
              >
                নির্বাচিত সময়ে কোনো বিক্রয় তথ্য নেই।
              </motion.div>
            ) : (
              <motion.div
                key={`chart-${range}`}
                className="sales-bar-chart"
                role="img"
                aria-label={`নির্বাচিত সময়ের বিক্রয় বার চার্ট, মোট ${formatCurrency(chartData.revenue, currencySymbol)}`}
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                transition={{ duration: 0.2 }}
              >
                {chartData.series.map((bucket, idx) => (
                  <div key={bucket.key} className="sales-bar-col">
                    <span className="sales-bar-value tabular">
                      {bucket.revenue > 0 ? formatCurrency(bucket.revenue, currencySymbol) : '—'}
                    </span>
                    <div className="sales-bar-track">
                      <motion.div
                        className={`sales-bar-fill ${bucket.revenue > 0 ? 'has-value' : ''}`}
                        style={{ height: `${bucket.percent}%` }}
                        initial={{ scaleY: 0 }}
                        animate={{ scaleY: 1 }}
                        transition={{
                          duration: 0.45,
                          delay: Math.min(idx * 0.035, 0.28),
                          ease: EASE_EDITORIAL,
                        }}
                        title={`${bucket.label}: ${formatCurrency(bucket.revenue, currencySymbol)} (${toBanglaDigits(bucket.orderCount)}টি অর্ডার)`}
                      />
                    </div>
                    <span className="sales-bar-label tabular">{bucket.label}</span>
                  </div>
                ))}
              </motion.div>
            )}
          </AnimatePresence>
        </div>
      </section>

      <section className="data-section" aria-labelledby="low-stock-heading">
        <div className="data-section-header">
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
            <AlertTriangle
              size={17}
              color={lowStockProducts.length > 0 ? 'var(--status-pending)' : 'var(--ink-muted)'}
              aria-hidden="true"
            />
            <h2 id="low-stock-heading" className="data-section-title tabular">
              কম স্টক সতর্কতা ({toBanglaDigits(lowStockProducts.length)}টি)
            </h2>
          </div>
          {onManageProducts && (
            <button type="button" className="btn btn-outline btn-sm" onClick={onManageProducts}>
              স্টক আপডেট করুন
            </button>
          )}
        </div>

        <div className="low-stock-body">
          {lowStockProducts.length === 0 ? (
            <div className="low-stock-empty">
              সব সক্রিয় পণ্যে পর্যাপ্ত স্টক রয়েছে ({toBanglaDigits(lowStockThreshold)}টির বেশি)।
            </div>
          ) : (
            <ul className="low-stock-list">
              {lowStockProducts.map((item, idx) => {
                const isOut = Number(item.stock) <= 0;
                return (
                  <motion.li
                    key={item.id}
                    className="low-stock-item"
                    initial={{ opacity: 0, x: -10 }}
                    animate={{ opacity: 1, x: 0 }}
                    transition={{
                      duration: 0.28,
                      delay: Math.min(idx * 0.04, 0.24),
                      ease: EASE_EDITORIAL,
                    }}
                  >
                    <div className="low-stock-info">
                      <span className="low-stock-name">{item.name}</span>
                      <span className="low-stock-meta tabular">
                        {item.sku} · {formatCurrency(item.price, currencySymbol)}
                      </span>
                    </div>
                    <span className={`low-stock-qty tabular ${isOut ? 'is-out' : 'is-low'}`}>
                      {isOut ? 'স্টক শেষ' : `বাকি ${toBanglaDigits(item.stock)}টি`}
                    </span>
                  </motion.li>
                );
              })}
            </ul>
          )}
        </div>
      </section>
    </div>
  );
}
