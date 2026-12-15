// Small helpers: escaping, prices, dates, links, the bookmarklet.

export const esc = s => String(s ?? '').replace(/[&<>"']/g, c => (
  { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

export const newId = () => Math.random().toString(36).slice(2, 10);

// Accepts 89.99, "89,99 €", "€1,299.00", "1.299,00 €", "EUR 12". Returns a number or null.
export function parsePrice(v) {
  if (v == null || v === '') return null;
  if (typeof v === 'number') return Number.isFinite(v) ? Math.round(v * 100) / 100 : null;
  let s = String(v).replace(/[^\d.,]/g, '');
  if (!/\d/.test(s)) return null;
  const dot = s.lastIndexOf('.');
  const comma = s.lastIndexOf(',');
  if (dot > -1 && comma > -1) {
    const dec = dot > comma ? '.' : ',';
    s = s.split(dec === '.' ? ',' : '.').join('').replace(dec, '.');
  } else if (comma > -1) {
    const parts = s.split(',');
    s = parts.length === 2 && parts[1].length !== 3 ? parts.join('.') : parts.join('');
  } else if (dot > -1) {
    const parts = s.split('.');
    if (parts.length > 2 || parts[parts.length - 1].length === 3) s = parts.join('');
  }
  const n = parseFloat(s);
  return Number.isFinite(n) ? Math.round(n * 100) / 100 : null;
}

const eur0 = new Intl.NumberFormat('es-ES', { style: 'currency', currency: 'EUR', maximumFractionDigits: 0 });
const eur2 = new Intl.NumberFormat('es-ES', { style: 'currency', currency: 'EUR', minimumFractionDigits: 2 });
export const money = n => (n == null ? '' : (Number.isInteger(n) ? eur0 : eur2).format(n));

const pad = n => String(n).padStart(2, '0');
export function today() {
  const d = new Date();
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}
export function shortDate(iso) {
  if (!iso) return '';
  const [y, m, d] = iso.split('-').map(Number);
  return new Date(y, m - 1, d).toLocaleDateString('en-GB', { day: 'numeric', month: 'short' });
}

export function hostname(url) {
  try { return new URL(url).hostname.replace(/^www\./, ''); } catch { return ''; }
}

export function extractUrl(text) {
  const m = String(text || '').match(/https?:\/\/\S+/i);
  return m ? m[0] : '';
}

// Title + image for a product link, via Microlink's free API (about 50 lookups a day).
// Shops rarely expose the price this way; the bookmarklet is better for that.
export async function fetchLinkInfo(url) {
  const ctl = new AbortController();
  const timer = setTimeout(() => ctl.abort(), 15000);
  try {
    const r = await fetch(`https://api.microlink.io/?url=${encodeURIComponent(url)}`, { signal: ctl.signal });
    const j = await r.json();
    if (j.status !== 'success') throw new Error(j.message || 'lookup failed');
    const d = j.data || {};
    return {
      title: String(d.title || '').replace(/^Amazon\.[a-z.]+\s*:\s*/i, '').trim(),
      image: (d.image && d.image.url) || '',
    };
  } finally {
    clearTimeout(timer);
  }
}

// Runs on the shop's page (as a bookmarklet), reads the product data there,
// and opens the app with it. Kept self-contained: it is turned into source text.
function grab(APP) {
  const q = s => document.querySelector(s);
  const meta = n => { const el = q(`meta[property="${n}"]`) || q(`meta[name="${n}"]`); return el ? el.content : ''; };
  let title = meta('og:title') || document.title;
  let image = meta('og:image');
  let price = meta('product:price:amount') || meta('og:price:amount');
  for (const s of document.querySelectorAll('script[type="application/ld+json"]')) {
    try {
      const list = [].concat(JSON.parse(s.textContent)).flatMap(x => (x && x['@graph'] ? x['@graph'] : [x]));
      for (const o of list) {
        if (!o || !String(o['@type']).includes('Product')) continue;
        title = o.name || title;
        const im = [].concat(o.image || [])[0];
        image = image || (im && (im.url || im)) || '';
        const off = [].concat(o.offers || [])[0];
        price = price || (off && (off.price || off.lowPrice || (off.priceSpecification && off.priceSpecification.price))) || '';
      }
    } catch (e) { /* not JSON we understand */ }
  }
  const at = q('#productTitle');
  if (at) title = at.textContent.trim();
  const ap = q('#corePrice_feature_div .a-offscreen') || q('#corePriceDisplay_desktop_feature_div .a-offscreen') || q('.a-price .a-offscreen');
  if (ap && ap.textContent.trim()) price = ap.textContent.trim();
  const ai = q('#landingImage');
  if (ai) image = ai.getAttribute('data-old-hires') || ai.src || image;
  const p = new URLSearchParams({ url: location.href, title: title || '', image: typeof image === 'string' ? image : '', price: String(price || '') });
  window.open(APP + '#/add?' + p.toString(), '_blank');
}

export const makeBookmarklet = appUrl =>
  'javascript:' + encodeURIComponent(`(${grab.toString()})(${JSON.stringify(appUrl)})`);
