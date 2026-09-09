/* Shared monthly promotion rules. Asia/Manila is UTC+08:00, without DST. */
(function (root) {
  'use strict';
  function campaignEnd(product) {
    const raw = String(product.saleMonth || product.saleUntil || product.sale_until || '');
    const m = /^(\d{4})-(\d{2})(?:$|-|T)/.exec(raw);
    if (!m) return null;
    const year = Number(m[1]), month = Number(m[2]);
    if (month < 1 || month > 12) return null;
    return Date.UTC(year, month, 1) - 8 * 3600000;
  }
  function campaignStart(product) {
    const end = campaignEnd(product);
    if (end === null) return null;
    const nextMonth = new Date(end + 8 * 3600000);
    return Date.UTC(nextMonth.getUTCFullYear(), nextMonth.getUTCMonth() - 1, 1) - 8 * 3600000;
  }
  function quote(product, now = Date.now()) {
    const original = Math.max(0, Number(product.price) || 0);
    const end = campaignEnd(product);
    const requested = Math.min(100, Math.max(0, Number(product.salePercentage ?? product.sale_percentage) || 0));
    const active = available(product) && end !== null && now >= campaignStart(product) && now < end && requested > 0;
    const discount = active ? requested : 0;
    return { original, price: Math.round(original * (100 - discount)) / 100, discount, active, end, expired: requested > 0 && (end === null || now >= end) };
  }
  function available(product) {
    if (!product || product.status === 'Sold Out' || product.status === 'Hidden') return false;
    return product.stockQty == null || Number(product.stockQty) > 0;
  }
  const api = { quote, campaignEnd, campaignStart, available };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  root.TaraPricing = api;
})(typeof window !== 'undefined' ? window : globalThis);
