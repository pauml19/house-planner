// The kitchen, drawn to scale (1 unit = 1 cm), seen from the front.
// Trial corner: shelf + rail + crock + utensils/gadgets drawers on the left, stove in the middle,
// knife strip + window + counter on the right. Only the utensils drawer opens so far.

import { esc } from './util.js';
import { FRONT, TOP, SIZE } from './art.js';
import { placeOf } from './places.js';

const O = '#5b4636';
const FLOOR = 262;                 // y of the floor line
const Y = h => FLOOR - h;          // height above the floor -> y
const COUNTER = 92;                // worktop height (cm)
const SHELF = 180;                 // open shelf (cm above the floor)
const RAIL = 163;                  // hanging rail
const STRIP = 141;                 // magnetic knife strip
const VIEW = { x: -14, y: 6, w: 312, h: 282 };

// Drawers that zoom in to a view from above. Interior sizes in cm.
export const DRAWERS = {
  'drawer-utensils': { label: 'Utensils drawer', x: 2, w: 58, ready: true, inner: { w: 54, l: 46 } },
  'drawer-gadgets': { label: 'Gadgets drawer', x: 60, w: 58, ready: false },
  'drawer-cutlery': { label: 'Cutlery drawer', x: 182, w: 48, ready: false },
};
const CABINETS = {
  'cab-pots': { label: 'Pots & pans cabinet' },
  'cab-appliances': { label: 'Appliances cabinet' },
  'cab-baking': { label: 'Baking cabinet' },
};

const PRIORITY_RANK = { must: 0, nice: 1, capricho: 2 };
const order = (a, b) => (a.status === b.status ? 0 : a.status === 'have' ? -1 : 1) ||
  (PRIORITY_RANK[a.priority] ?? 1) - (PRIORITY_RANK[b.priority] ?? 1) || (a.order ?? 0) - (b.order ?? 0);

// The photo to show instead of the drawing, if any: the product you got, or the Pick you want.
function photoFor(n) {
  const opts = (n.options || []).filter(o => o.image);
  if (!opts.length) return null;
  const got = opts.find(o => o.got);
  if (n.status === 'have') return (got || opts.find(o => o.level === 'pick') || opts[0]).image;
  return (opts.find(o => o.level === 'pick') || opts[0]).image;
}

function sizeOf(n) {
  const a = FRONT[n.id];
  if (a) return [a.w, a.h];
  return SIZE[n.id] || [14, 14];
}

// One item, positioned with its box's top-left at (x, y).
// Shop photos are nearly always square with the product centred and filling ~85% of the frame,
// so the photo is drawn as a square around the item's real-size box; white is blended away.
// flip: turn the drawing upside down (knives hang point-up, like in shop photos).
function itemSVG(n, x, y, { flip = false } = {}) {
  const [w, h] = sizeOf(n);
  const want = n.status === 'want';
  const photo = photoFor(n);
  let body;
  if (photo) {
    const s = Math.max(w, h) / 0.85;
    body = `<g class="photo ${want ? 'ghost-photo' : ''}"><image href="${esc(photo)}" x="${((w - s) / 2).toFixed(2)}" y="${((h - s) / 2).toFixed(2)}" width="${s.toFixed(2)}" height="${s.toFixed(2)}" preserveAspectRatio="xMidYMid meet"/></g>`;
  } else if (FRONT[n.id]) {
    const turn = flip ? `transform="rotate(180 ${w / 2} ${h / 2})"` : '';
    body = `<g ${want ? 'filter="url(#ghost)"' : ''}><g ${turn}>${FRONT[n.id].draw()}</g></g>`;
  } else {
    const fs = Math.min(w, h) * 0.7;
    body = `<g ${want ? 'filter="url(#ghost)"' : ''}><rect width="${w}" height="${h}" rx="${Math.min(w, h) / 4}" fill="#fffaf2" stroke="${O}" stroke-width=".45"/>
      <text x="${w / 2}" y="${h / 2}" font-size="${fs}" text-anchor="middle" dominant-baseline="central">${esc(n.icon || '📦')}</text></g>`;
  }
  return `<a href="#/kitchen/${encodeURIComponent(n.id)}" class="it">
    <title>${esc(n.name)}${want ? ' (wanted)' : ''}</title>
    <g transform="translate(${x.toFixed(2)} ${y.toFixed(2)})">${body}<rect class="hit" width="${w}" height="${h}" fill="transparent"/></g></a>`;
}

// Lay items left to right along [x0, x1]; returns { svg, overflow }.
function row(items, x0, x1, gap, yFor, opts) {
  let x = x0, svg = '';
  const overflow = [];
  for (const n of items) {
    const [w] = sizeOf(n);
    if (w === 0) continue;
    if (x + w > x1) { overflow.push(n); continue; }
    svg += itemSVG(n, x, yFor(n), opts);
    x += w + gap;
  }
  return { svg, overflow };
}

// ---------------------------------------------------------------- room pieces

const r = (x, y, w, h, rx, fill, s = 0.5) => `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${rx}" fill="${fill}" stroke="${O}" stroke-width="${s}"/>`;

function roomBack() {
  let tiles = '';
  for (let y = Y(COUNTER) - 3; y > Y(150); y -= 7.5) tiles += `<line x1="0" x2="296" y1="${y}" y2="${y}" stroke="#ead9c3" stroke-width=".5"/>`;
  for (let x = 0; x < 296; x += 11) tiles += `<line x1="${x}" x2="${x}" y1="${Y(150)}" y2="${Y(COUNTER)}" stroke="#ead9c3" stroke-width=".5"/>`;
  return `
    <rect x="${VIEW.x}" y="${VIEW.y}" width="${VIEW.w}" height="${FLOOR - VIEW.y}" fill="#f5e7d4"/>
    <rect x="0" y="${Y(150)}" width="296" height="${150 - COUNTER}" fill="#fbf4ea"/>${tiles}
    <rect x="${VIEW.x}" y="${FLOOR}" width="${VIEW.w}" height="${VIEW.y + VIEW.h - FLOOR}" fill="#dcb489"/>
    ${[0, 40, 80, 120, 160, 200, 240, 280].map(x => `<line x1="${x}" x2="${x - 6}" y1="${FLOOR}" y2="${VIEW.y + VIEW.h}" stroke="#c99f73" stroke-width=".6"/>`).join('')}
    <ellipse cx="150" cy="${FLOOR + 11}" rx="70" ry="5" fill="#e6a985" opacity=".6"/>`;
}

function windowPiece() {
  const x = 206, y = Y(228), w = 74, h = 70;
  return `${r(x - 2, y - 2, w + 4, h + 4, 3, '#fffaf3')}
    <rect x="${x}" y="${y}" width="${w}" height="${h}" fill="#cfe7f1"/>
    <path d="M${x} ${y + h} Q${x + 20} ${y + 40} ${x + 40} ${y + 52} T${x + w} ${y + 44} V${y + h} Z" fill="#b9d9a7"/>
    <circle cx="${x + 58}" cy="${y + 16}" r="6" fill="#fff1c4"/>
    <line x1="${x + w / 2}" y1="${y}" x2="${x + w / 2}" y2="${y + h}" stroke="#fffaf3" stroke-width="2.2"/>
    ${r(x - 5, y + h + 1, w + 10, 3, 1.2, '#f2e3cf')}
    <text x="${x + 64}" y="${y + h - 1}" font-size="13" text-anchor="middle">🪴</text>`;
}

function shelfPiece() {
  return `${r(2, Y(SHELF), 116, 2.6, 1, '#c99766')}
    <path d="M10 ${Y(SHELF - 2.6)} V${Y(SHELF - 9)} H16" fill="none" stroke="${O}" stroke-width=".7"/>
    <path d="M110 ${Y(SHELF - 2.6)} V${Y(SHELF - 9)} H104" fill="none" stroke="${O}" stroke-width=".7"/>
    ${r(6, Y(RAIL) - 0.8, 84, 1.6, 0.8, '#b9a796')}
    ${[14, 38, 62, 84].map(x => `<circle cx="${x}" cy="${Y(RAIL)}" r=".9" fill="${O}"/>`).join('')}`;
}

function hoodPiece() {
  return `${r(141, VIEW.y - 2, 20, Y(205) - VIEW.y + 2, 0, '#eee4d8')}
    <path d="M124 ${Y(180)} L138 ${Y(205)} H164 L178 ${Y(180)} Z" fill="#eee4d8" stroke="${O}" stroke-width=".5"/>
    ${r(122, Y(180), 58, 3, 1.2, '#e2d5c4')}`;
}

function basePieces(counts) {
  const drawer = (id, x, y, w, h) => {
    const d = DRAWERS[id];
    const c = counts[id] || { have: 0, want: 0 };
    const label = c.have || c.want ? `${c.have ? c.have + ' ✓' : ''}${c.have && c.want ? ' · ' : ''}${c.want ? c.want + ' ☆' : ''}` : '';
    return `<g class="drawer-front" data-action="open-drawer" data-drawer="${id}" role="button" tabindex="0" aria-label="Open ${esc(d.label)}">
      ${r(x, y, w, h, 1.5, '#a9c3a3')}${r(x + w / 2 - 7, y + h / 2 - 0.9, 14, 1.8, 0.9, '#6f8a69', 0.3)}
      ${label ? `<g transform="translate(${x + w - 3} ${y + 3})"><rect x="${-label.length * 1.55 - 2}" y="-0.2" width="${label.length * 1.55 + 2}" height="4.6" rx="2.3" fill="#fffdf9" opacity=".92"/><text x="-1" y="3.4" font-size="3.3" text-anchor="end" fill="${O}" font-weight="600">${label}</text></g>` : ''}
    </g>`;
  };
  const cab = (id, x, y, w, h, doors = 2) => {
    let s = `<g class="cab-front" data-action="open-cabinet" data-cabinet="${id}" role="button" tabindex="0" aria-label="Open ${esc(CABINETS[id].label)}">`;
    const dw = w / doors;
    for (let i = 0; i < doors; i++) {
      s += r(x + i * dw + 0.4, y, dw - 0.8, h, 1.5, '#a9c3a3');
      const hx = i % 2 === 0 ? x + (i + 1) * dw - 4 : x + i * dw + 3;
      s += r(hx, y + 5, 1.6, 10, 0.8, '#6f8a69', 0.3);
    }
    return s + '</g>';
  };
  return `
    ${r(0, Y(COUNTER) + 3.5, 120, COUNTER - 9.5, 0, '#e9e0d2')}
    ${drawer('drawer-utensils', 2, Y(88), 57, 15)}
    ${drawer('drawer-gadgets', 61, Y(88), 57, 15)}
    ${cab('cab-pots', 2, Y(71), 116, 64)}
    ${r(180, Y(COUNTER) + 3.5, 116, COUNTER - 9.5, 0, '#e9e0d2')}
    ${drawer('drawer-cutlery', 182, Y(88), 48, 15)}
    ${r(232, Y(88), 62, 15, 1.5, '#a9c3a3')}${r(256, Y(88) + 6.6, 14, 1.8, 0.9, '#6f8a69', 0.3)}
    ${cab('cab-appliances', 182, Y(71), 112, 64)}
    <rect x="0" y="${Y(6)}" width="296" height="6" fill="#cdbfae"/>
    ${r(-1, Y(COUNTER), 122, 4, 1.2, '#d6a874')}${r(179, Y(COUNTER), 118, 4, 1.2, '#d6a874')}`;
}

function stovePiece() {
  return `${r(121, Y(COUNTER) + 4, 58, COUNTER - 10, 1.5, '#efe7dc')}
    ${[132, 142, 158, 168].map(x => `<circle cx="${x}" cy="${Y(COUNTER) + 8.5}" r="2" fill="#fffdf8" stroke="${O}" stroke-width=".4"/>`).join('')}
    ${r(127, Y(76), 46, 3, 1.5, '#bcae9d', 0.4)}
    ${r(126, Y(70), 48, 30, 3, '#4b413d')}
    <rect x="130" y="${Y(67)}" width="40" height="4" rx="1.5" fill="#fff" opacity=".18"/>
    ${r(120, Y(COUNTER) - 1.2, 60, 5.2, 1.5, '#3f3835')}`;
}

// ---------------------------------------------------------------- the scene

export function kitchenHTML(needs, ui) {
  const shown = needs.filter(n => n.status === 'have' || n.status === 'want').sort(order);
  const by = {};
  for (const n of shown) (by[placeOf(n)] ||= []).push(n);
  const at = p => by[p] || [];
  const overflowTo = {};
  const spill = (list, to) => { if (list.length) (overflowTo[to] ||= []).push(...list); };

  // Shelf: items stand on the plank.
  const shelf = row(at('shelf'), 5, 116, 2.5, n => Y(SHELF) - sizeOf(n)[1]);
  spill(shelf.overflow, 'cab-pots');
  // Rail: items hang from hooks.
  const rail = row(at('rail'), 8, 90, 2.5, () => Y(RAIL) + 0.5);
  spill(rail.overflow, 'cab-baking');
  // Knife strip: knives hang point up, the magnet holding the blade a little below the tip.
  const strip = row(at('knife-strip'), 190, 240, 2.5, () => Y(STRIP) - 8, { flip: true });
  spill(strip.overflow, 'drawer-gadgets');

  // Counter: boards lean at the back; everything else stands in a row.
  const boards = at('counter').filter(n => /cutting-board|board-for/.test(n.id));
  const standing = at('counter').filter(n => !boards.includes(n));
  let back = '';
  [[4, 0], [186, 1], [14, 2]].forEach(([x], i) => {
    const b = boards[i];
    if (b) back += `<g transform="rotate(-4 ${x} ${Y(COUNTER)})">${itemSVG(b, x, Y(COUNTER) - sizeOf(b)[1])}</g>`;
  });
  spill(boards.slice(3), 'cab-pots');
  const leftCounter = row(standing, 4, 96, 2.5, n => Y(COUNTER) - sizeOf(n)[1]);
  const rightCounter = row(leftCounter.overflow, 186, 294, 2.5, n => Y(COUNTER) - sizeOf(n)[1]);
  spill(rightCounter.overflow, 'cab-appliances');

  // Crock: tools stand in a pot at the right end of the left counter.
  const crockItems = at('crock').slice(0, 4);
  spill(at('crock').slice(4), 'drawer-utensils');
  const crockX = 101, crockW = 13, crockH = 15;
  let crock = '';
  crockItems.forEach((n, i) => {
    const [w, h] = sizeOf(n);
    const ang = (i - (crockItems.length - 1) / 2) * 11;
    const cx = crockX + crockW / 2 + (i - (crockItems.length - 1) / 2) * 2.2;
    crock += `<g transform="rotate(${ang} ${cx} ${Y(COUNTER) - 4})">${itemSVG(n, cx - w / 2, Y(COUNTER) - 4 - h)}</g>`;
  });
  crock += `<path d="M${crockX} ${Y(COUNTER) - crockH} H${crockX + crockW} L${crockX + crockW - 1} ${Y(COUNTER)} H${crockX + 1} Z" fill="#e08a62" stroke="${O}" stroke-width=".5"/>
    <rect x="${crockX - 0.4}" y="${Y(COUNTER) - crockH - 0.6}" width="${crockW + 0.8}" height="1.6" rx=".8" fill="#d2774f" stroke="${O}" stroke-width=".4"/>`;

  // Stovetop: up to three pots/pans, overlapping a little like on a real hob.
  const stoveItems = at('stovetop').slice(0, 3);
  spill(at('stovetop').slice(3), 'cab-pots');
  let stove = '';
  const stoveX = [121, 140, 150];
  stoveItems.forEach((n, i) => {
    const [, h] = sizeOf(n);
    stove += itemSVG(n, stoveX[i] + (i === 2 ? 4 : 0), Y(COUNTER) - 1.2 - h + (i === 1 ? -3 : 0));
  });

  // Counts for drawers (what's inside, including spill-over).
  const counts = {};
  for (const id of [...Object.keys(DRAWERS), ...Object.keys(CABINETS)]) {
    const list = [...at(id), ...(overflowTo[id] || [])];
    counts[id] = { have: list.filter(n => n.status === 'have').length, want: list.filter(n => n.status === 'want').length, list };
  }

  const stripHave = needs.find(n => n.id === 'magnetic-knife-strip');
  const stripGhost = stripHave && stripHave.status !== 'have' ? 'filter="url(#ghost)"' : '';

  const scene = `<svg class="kitchen-svg" viewBox="${VIEW.x} ${VIEW.y} ${VIEW.w} ${VIEW.h}" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="Kitchen">
    <defs>
      <filter id="ghost" color-interpolation-filters="sRGB">
        <feColorMatrix type="matrix" values="0 0 0 0 .42  0 0 0 0 .37  0 0 0 0 .33  0 0 0 .26 0"/>
      </filter>
    </defs>
    ${roomBack()}
    ${windowPiece()}
    ${shelfPiece()}
    ${hoodPiece()}
    ${shelf.svg}${rail.svg}
    <g ${stripGhost}>${r(187, Y(STRIP) - 1.6, 56, 2.6, 1.2, '#5e5049')}</g>
    ${strip.svg}
    ${back}
    ${basePieces(counts)}
    ${stovePiece()}
    ${stove}
    ${leftCounter.svg}${rightCounter.svg}
    ${crock}
  </svg>`;

  const have = shown.filter(n => n.status === 'have').length;
  return `<div class="kitchen-page">
    <div class="kitchen-legend">
      <span><b class="dot have"></b> ${have} you have</span>
      <span><b class="dot want"></b> ${shown.length - have} on the wishlist (grey)</span>
      <span class="muted small">Trial corner. Tap things to open them, tap the top-left drawer to look inside.</span>
    </div>
    <div class="scene-wrap ${ui.openDrawer ? 'zoomed' : ''}" data-scroll="kitchen">
      <div class="cam" ${ui.cam ? `style="transform:${ui.cam}"` : ''}>${scene}</div>
      ${ui.openDrawer ? drawerViewHTML(ui.openDrawer, counts[ui.openDrawer].list, ui.calm) : ''}
    </div>
  </div>`;
}

// ---------------------------------------------------------------- inside a drawer, from above

function drawerViewHTML(id, list, calm) {
  const d = DRAWERS[id];
  const inner = d.inner || { w: 54, l: 46 };
  const pad = 3.5;
  // Tools lie head-to-toe, alternating, so wide heads sit next to thin handles.
  let x = 1.5, tools = '', flip = false;
  const notFit = [];
  const dividers = [12, 24, 36].map(y => `<rect x="0.5" y="${y}" width="${inner.w - 1}" height=".35" fill="#e6d6bf"/>`).join('');
  for (const n of list) {
    const art = TOP[n.id];
    const w = art ? art.w : 8, l = art ? art.l : 20;
    if (x + w > inner.w - 1 || l > inner.l - 1) { notFit.push(n); continue; }
    const want = n.status === 'want';
    const y = (inner.l - l) / 2;
    const body = art
      ? art.draw()
      : `<rect width="${w}" height="${l}" rx="2" fill="#fffaf2" stroke="${O}" stroke-width=".4"/><text x="${w / 2}" y="${l / 2}" font-size="${w * 0.7}" text-anchor="middle" dominant-baseline="central">${esc(n.icon || '📦')}</text>`;
    const turn = flip ? ` rotate(180 ${w / 2} ${l / 2})` : '';
    tools += `<a href="#/kitchen/${encodeURIComponent(n.id)}" class="it"><title>${esc(n.name)}</title>
      <g transform="translate(${x.toFixed(2)} ${y})${turn}"><g ${want ? 'filter="url(#ghost2)"' : ''}>${body}</g><rect width="${w}" height="${l}" fill="transparent"/></g></a>`;
    x += (w > 6 ? w * 0.62 : w) + 1.2;
    flip = !flip;
  }
  const W = inner.w + pad * 2, L = inner.l + pad * 2;
  return `<div class="drawer-view ${calm ? 'calm' : ''}" role="dialog" aria-label="${esc(d.label)}">
    <div class="drawer-bar">
      <button class="btn" data-action="close-drawer">← Back to the kitchen</button>
      <strong>${esc(d.label)}</strong>
    </div>
    <svg class="drawer-svg" viewBox="${-pad} ${-pad} ${W} ${L}" xmlns="http://www.w3.org/2000/svg">
      <defs><filter id="ghost2" color-interpolation-filters="sRGB"><feColorMatrix type="matrix" values="0 0 0 0 .42  0 0 0 0 .37  0 0 0 0 .33  0 0 0 .28 0"/></filter></defs>
      <rect x="${-pad}" y="${-pad}" width="${W}" height="${L}" rx="3" fill="#c99766" stroke="${O}" stroke-width=".5"/>
      <rect x="0" y="0" width="${inner.w}" height="${inner.l}" rx="1.5" fill="#f3e6d3" stroke="${O}" stroke-width=".4"/>
      ${dividers}${tools}
    </svg>
    ${notFit.length ? `<p class="small muted center">No room left in this drawer: ${notFit.map(n => esc(n.name)).join(', ')}</p>` : ''}
    ${list.length ? '' : '<p class="muted center">Empty for now.</p>'}
  </div>`;
}

// Big picture of one item for its pop-up: its photo, else its drawing, else its emoji.
export function previewHTML(n) {
  const photo = photoFor(n);
  if (photo) return `<img src="${esc(photo)}" alt="" referrerpolicy="no-referrer">`;
  const front = FRONT[n.id] && FRONT[n.id].w ? FRONT[n.id] : null;
  const top = TOP[n.id];
  const art = front ? { w: front.w, h: front.h, draw: front.draw } : top ? { w: top.w, h: top.l, draw: top.draw } : null;
  if (art) {
    const p = Math.max(art.w, art.h) * 0.08;
    return `<svg viewBox="${-p} ${-p} ${art.w + 2 * p} ${art.h + 2 * p}" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">${art.draw()}</svg>`;
  }
  return `<span class="kpop-emoji">${esc(n.icon || '📦')}</span>`;
}

// Camera: zoom so the drawer fills the view. Returns a CSS transform for .cam.
export function cameraTo(wrap, target) {
  const cam = wrap.querySelector('.cam');
  const c = wrap.getBoundingClientRect();
  const k = cam.getBoundingClientRect();
  const t = target.getBoundingClientRect();
  const s = Math.min(c.width / t.width, c.height / t.height) * 0.8;
  const tx = c.left + c.width / 2 - k.left - s * (t.left + t.width / 2 - k.left);
  const ty = c.top + c.height / 2 - k.top - s * (t.top + t.height / 2 - k.top);
  return `translate(${tx.toFixed(1)}px, ${ty.toFixed(1)}px) scale(${s.toFixed(3)})`;
}
