// The kitchen, drawn to scale (1 unit = 1 cm), seen from the front.
// Left to right: fridge, appliance larder, prep counter with open shelf + rail, stove + hood,
// knife strip + sink under the window, dishwasher run with glass wall cabinets, table corner.
// Every drawer, cabinet and the fridge opens: the camera zooms in, then you look inside
// (drawers from above, cabinets and fridge from the front with the doors open).

import { esc } from './util.js';
import { FRONT, TOP, SIZE } from './art.js';
import { placeOf } from './places.js';

const O = '#5b4636';
const FLOOR = 262;                 // y of the floor line
const Y = h => FLOOR - h;          // height above the floor -> y
const COUNTER = 92;                // worktop height (cm)
const SHELF = 180;                 // open shelf
const RAIL = 163;                  // hanging rail
const STRIP = 150;                 // magnetic knife strip
export const VIEW = { x: -166, y: 6, w: 782, h: 282 };
const SAGE = '#a9c3a3', SAGE_D = '#6f8a69', WOOD = '#d6a874', CARCASS = '#e9e0d2';

// Everything that opens. Interior sizes in cm (drawers: width × length, cabinets: width × height).
export const CONTAINERS = {
  'drawer-utensils': { kind: 'drawer', label: 'Utensils drawer', inner: { w: 53, l: 46 } },
  'drawer-gadgets': { kind: 'drawer', label: 'Gadgets drawer', inner: { w: 53, l: 46 } },
  'drawer-cutlery': { kind: 'drawer', label: 'Cutlery drawer', inner: { w: 52, l: 46 } },
  'cab-pots': { kind: 'cabinet', label: 'Pots & pans cabinet', inner: { w: 112, h: 60 }, doors: 2 },
  'cab-baking': { kind: 'cabinet', label: 'Baking cabinet', inner: { w: 52, h: 60 }, doors: 1 },
  'cab-appliances': { kind: 'cabinet', label: 'Appliance larder', inner: { w: 70, h: 200 }, doors: 2, pantry: true },
  'fridge': { kind: 'fridge', label: 'Fridge', inner: { w: 62, h: 112 } },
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

// The drawing of an item: from the front, or from above (inside a drawer) when `top`.
function artFor(n, top) {
  const t = TOP[n.id], f = FRONT[n.id];
  if (top && t) return { w: t.w, h: t.l, draw: t.draw };
  if (f && f.w) return f;
  if (t) return { w: t.w, h: t.l, draw: t.draw };
  return null;
}
function dims(n, top = false) {
  if (n.id === 'magnetic-knife-strip') return [0, 0];       // the strip is part of the wall
  const a = artFor(n, top);
  return a ? [a.w, a.h] : SIZE[n.id] || [14, 14];
}

// One item with its box's top-left at (x, y).
// Shop photos are nearly always square with the product centred and filling ~85% of the frame,
// so the photo is drawn as a square around the item's real-size box; white is blended away.
// flip: turn the drawing upside down (knives hang point-up, like in shop photos).
function itemSVG(n, x, y, { flip = false, top = false, filter = 'ghost' } = {}) {
  const [w, h] = dims(n, top);
  const want = n.status === 'want';
  const photo = photoFor(n);
  const art = artFor(n, top);
  const ghost = want ? `filter="url(#${filter})"` : '';
  let body;
  if (photo) {
    const s = Math.max(w, h) / 0.85;
    body = `<g class="photo ${want ? 'ghost-photo' : ''}"><image href="${esc(photo)}" x="${((w - s) / 2).toFixed(2)}" y="${((h - s) / 2).toFixed(2)}" width="${s.toFixed(2)}" height="${s.toFixed(2)}" preserveAspectRatio="xMidYMid meet"/></g>`;
  } else if (art) {
    const turn = flip ? `transform="rotate(180 ${w / 2} ${h / 2})"` : '';
    body = `<g ${ghost}><g ${turn}>${art.draw()}</g></g>`;
  } else {
    const fs = Math.min(w, h) * 0.7;
    body = `<g ${ghost}><rect width="${w}" height="${h}" rx="${Math.min(w, h) / 4}" fill="#fffaf2" stroke="${O}" stroke-width=".45"/>
      <text x="${w / 2}" y="${h / 2}" font-size="${fs}" text-anchor="middle" dominant-baseline="central">${esc(n.icon || '📦')}</text></g>`;
  }
  return `<a href="#/kitchen/${encodeURIComponent(n.id)}" class="it">
    <title>${esc(n.name)}${want ? ' (wanted)' : ''}</title>
    <g transform="translate(${x.toFixed(2)} ${y.toFixed(2)})">${body}<rect class="hit" width="${w}" height="${h}" fill="transparent"/></g></a>`;
}

// Lay items left to right over several stretches [[x0, x1], ...]; returns { svg, overflow }.
// Each item goes into the first stretch that still has room for it.
function rowAcross(items, stretches, gap, yFor, opts) {
  const free = stretches.map(([x0, x1]) => ({ x: x0, x1 }));
  let svg = '';
  const overflow = [];
  for (const n of items) {
    const [w] = dims(n);
    if (w === 0) continue;
    const s = free.find(f => f.x + w <= f.x1);
    if (!s) { overflow.push(n); continue; }
    svg += itemSVG(n, s.x, yFor(n), opts);
    s.x += w + gap;
  }
  return { svg, overflow };
}

// ---------------------------------------------------------------- room pieces

const r = (x, y, w, h, rx, fill, s = 0.5) => `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${rx}" fill="${fill}" stroke="${O}" stroke-width="${s}"/>`;
const handleH = (x, y, w = 14) => r(x, y, w, 1.8, 0.9, SAGE_D, 0.3);
const handleV = (x, y, h = 10) => r(x, y, 1.6, h, 0.8, SAGE_D, 0.3);

function roomBack() {
  const bottom = VIEW.y + VIEW.h;
  let tiles = '';
  for (let y = Y(COUNTER) - 3; y > Y(150); y -= 7.5) tiles += `<line x1="0" x2="402" y1="${y}" y2="${y}" stroke="#ead9c3" stroke-width=".5"/>`;
  for (let x = 0; x < 402; x += 11) tiles += `<line x1="${x}" x2="${x}" y1="${Y(150)}" y2="${Y(COUNTER)}" stroke="#ead9c3" stroke-width=".5"/>`;
  let planks = '';
  for (let x = VIEW.x + 10; x < VIEW.x + VIEW.w; x += 40) planks += `<line x1="${x}" x2="${x - 6}" y1="${FLOOR}" y2="${bottom}" stroke="#c99f73" stroke-width=".6"/>`;
  let wainscot = '';
  for (let x = 420; x < VIEW.x + VIEW.w; x += 12) wainscot += `<line x1="${x}" x2="${x}" y1="${Y(95)}" y2="${Y(8)}" stroke="#dcc5aa" stroke-width=".6"/>`;
  return `
    <rect x="${VIEW.x}" y="${VIEW.y}" width="${VIEW.w}" height="${FLOOR - VIEW.y}" fill="#f5e7d4"/>
    <rect x="414" y="${VIEW.y}" width="${VIEW.x + VIEW.w - 414}" height="${FLOOR - VIEW.y}" fill="#f2e0cb"/>
    <rect x="414" y="${Y(95)}" width="${VIEW.x + VIEW.w - 414}" height="95" fill="#ead6bd"/>${wainscot}
    ${r(414, Y(96), VIEW.x + VIEW.w - 414, 2.4, 0.8, '#e2c9aa', 0.4)}
    <rect x="${VIEW.x}" y="${Y(8)}" width="${VIEW.w}" height="8" fill="#e3cfb6"/>
    <rect x="0" y="${Y(150)}" width="402" height="${150 - COUNTER}" fill="#fbf4ea"/>${tiles}
    <rect x="${VIEW.x}" y="${FLOOR}" width="${VIEW.w}" height="${bottom - FLOOR}" fill="#dcb489"/>${planks}`;
}

function fridgePiece(counts) {
  const x = -158, w = 70;
  return `<g class="cab-front" data-action="open-drawer" data-drawer="fridge" role="button" tabindex="0" aria-label="Open the fridge">
    ${r(x, Y(186), w, 184, 5, '#f4efe7')}
    ${r(x + 1.5, Y(184), w - 3, 118, 4, '#fbf8f2')}
    ${r(x + 1.5, Y(63), w - 3, 59, 4, '#fbf8f2')}
    ${r(x + w - 8, Y(170), 2.4, 32, 1.2, '#d8d1c6', 0.4)}${r(x + w - 8, Y(58), 2.4, 18, 1.2, '#d8d1c6', 0.4)}
    <g transform="rotate(-4 ${x + 24} ${Y(150)})">${r(x + 17, Y(158), 14, 17, 0.6, '#fffdf8', 0.35)}
      <path d="M${x + 19} ${Y(145)} l3 -4 l3 3 l3 -5 l3 6" fill="none" stroke="#9bbfd9" stroke-width=".7"/></g>
    <circle cx="${x + 24}" cy="${Y(157)}" r="1.3" fill="#e3806c" stroke="${O}" stroke-width=".3"/>
    <circle cx="${x + 44}" cy="${Y(128)}" r="2.2" fill="#f3d27a" stroke="${O}" stroke-width=".35"/>
    ${r(x + 38, Y(132), 13, 9, 0.5, '#e9f2f8', 0.3)}
    ${r(x + 4, Y(2), 6, 2, 0.6, '#cfc6ba', 0.3)}${r(x + w - 10, Y(2), 6, 2, 0.6, '#cfc6ba', 0.3)}
    ${badge(counts.fridge, x + w - 12, Y(182))}
  </g>`;
}

function larderPiece(counts) {
  const x = -84, w = 78, top = 218;
  return `${r(x, Y(6), w, 6, 0, '#cdbfae', 0.3)}
    <path d="M${x + 14} ${Y(top)} l3 -14 h${w - 34} l3 14 Z" fill="#e2c08f" stroke="${O}" stroke-width=".45"/>
    <path d="M${x + 18} ${Y(top + 6)} h${w - 36} M${x + 17} ${Y(top + 10)} h${w - 34}" stroke="#c9a06c" stroke-width=".5"/>
    <g class="cab-front" data-action="open-drawer" data-drawer="cab-appliances" role="button" tabindex="0" aria-label="Open the appliance larder">
      ${r(x + 0.4, Y(top), w / 2 - 0.8, top - 6.5, 1.5, SAGE)}${r(x + w / 2 + 0.4, Y(top), w / 2 - 0.8, top - 6.5, 1.5, SAGE)}
      ${handleV(x + w / 2 - 4.5, Y(118), 22)}${handleV(x + w / 2 + 2.9, Y(118), 22)}
      ${badge(counts['cab-appliances'], x + w - 4, Y(top) + 3)}
    </g>`;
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

function windowPiece() {
  const x = 252, y = Y(228), w = 68, h = 68;
  return `${r(x - 2, y - 2, w + 4, h + 4, 3, '#fffaf3')}
    <rect x="${x}" y="${y}" width="${w}" height="${h}" fill="#cfe7f1"/>
    <path d="M${x} ${y + h} Q${x + 18} ${y + 38} ${x + 36} ${y + 50} T${x + w} ${y + 42} V${y + h} Z" fill="#b9d9a7"/>
    <circle cx="${x + 52}" cy="${y + 16}" r="6" fill="#fff1c4"/>
    <line x1="${x + w / 2}" y1="${y}" x2="${x + w / 2}" y2="${y + h}" stroke="#fffaf3" stroke-width="2.2"/>
    ${r(x - 5, y + h + 1, w + 10, 3, 1.2, '#f2e3cf')}
    <text x="${x + 58}" y="${y + h - 1}" font-size="13" text-anchor="middle">🪴</text>`;
}

function wallCabinets() {
  const x = 332, top = Y(222), h = 70;
  let s = '';
  for (const dx of [0, 34]) {
    s += r(x + dx, top, 33.4, h, 1.5, SAGE) + `<rect x="${x + dx + 3}" y="${top + 3}" width="27.4" height="${h - 6}" rx="1" fill="#eef5f3" stroke="${O}" stroke-width=".4"/>`;
    s += `<line x1="${x + dx + 3}" x2="${x + dx + 30.4}" y1="${top + h / 2}" y2="${top + h / 2}" stroke="${O}" stroke-width=".4"/>`;
  }
  // plates below, glasses above (decoration)
  for (let i = 0; i < 4; i++) s += `<ellipse cx="${x + 16.7}" cy="${top + h - 4.5 - i * 1.6}" rx="11" ry="1.2" fill="#fffdf8" stroke="${O}" stroke-width=".3"/>`;
  s += `<path d="M${x + 39} ${top + h - 3} h20 l-2 -9 h-16 Z" fill="#f2d9b8" stroke="${O}" stroke-width=".35"/>`;
  for (const gx of [x + 6, x + 14, x + 22, x + 40, x + 48, x + 56]) s += `<path d="M${gx} ${top + h / 2 - 1.5} h5 l-0.6 -10 h-3.8 Z" fill="#ffffff" fill-opacity=".6" stroke="${O}" stroke-width=".3"/>`;
  s += handleV(x + 30, top + h - 14, 8) + handleV(x + 36, top + h - 14, 8);
  return s;
}

function stovePiece() {
  return `${r(121, Y(COUNTER) + 4, 58, COUNTER - 10, 1.5, '#efe7dc')}
    ${[132, 142, 158, 168].map(x => `<circle cx="${x}" cy="${Y(COUNTER) + 8.5}" r="2" fill="#fffdf8" stroke="${O}" stroke-width=".4"/>`).join('')}
    ${r(127, Y(76), 46, 3, 1.5, '#bcae9d', 0.4)}
    ${r(126, Y(70), 48, 30, 3, '#4b413d')}
    <rect x="130" y="${Y(67)}" width="40" height="4" rx="1.5" fill="#fff" opacity=".18"/>
    ${r(120, Y(COUNTER) - 1.2, 60, 5.2, 1.5, '#3f3835')}`;
}

function sinkPiece() {
  const fx = 286;
  return `<rect x="262" y="${Y(COUNTER) - 0.3}" width="50" height="1.6" fill="#bfc6ca" stroke="${O}" stroke-width=".35"/>
    ${r(fx - 3, Y(COUNTER) - 3, 6, 3, 1, '#c9cfd3', 0.4)}
    <path d="M${fx} ${Y(COUNTER + 3)} V${Y(118)} Q${fx} ${Y(127)} ${fx - 8} ${Y(127)} Q${fx - 15} ${Y(127)} ${fx - 15} ${Y(120)} V${Y(116)}" fill="none" stroke="${O}" stroke-width="2.6" stroke-linecap="round"/>
    <path d="M${fx} ${Y(COUNTER + 3)} V${Y(118)} Q${fx} ${Y(127)} ${fx - 8} ${Y(127)} Q${fx - 15} ${Y(127)} ${fx - 15} ${Y(120)} V${Y(116)}" fill="none" stroke="#dfe3e6" stroke-width="1.5" stroke-linecap="round"/>
    <path d="M${fx + 1} ${Y(100)} l6 -2" stroke="${O}" stroke-width="1.4" stroke-linecap="round"/>
    <path d="M${fx + 15} ${Y(COUNTER)} v-12 q0 -2 2 -2 h2 v-3 h2 v3 q2 0 2 2 v12 Z" fill="#b8d5e6" stroke="${O}" stroke-width=".4"/>`;
}

function tableCorner() {
  const wood = '#c99766', woodL = '#d9ab78';
  const chair = (x, dir) => {      // dir 1: backrest on the left, facing right
    const back = dir === 1 ? x : x + 36;
    const front = dir === 1 ? x + 33 : x + 0.5;
    return `${r(back, Y(94), 4, 94, 1.5, wood)}
      ${[60, 72, 84].map(h => r(dir === 1 ? back + 1 : back - 1, Y(h), 4, 2.2, 1, woodL, 0.35)).join('')}
      ${r(front, Y(45), 3.5, 45, 1.2, wood)}
      ${r(x, Y(48), 40, 4, 1.5, woodL)}
      ${r(x + 4, Y(51.5), 32, 3.6, 1.8, '#e08a62')}`;
  };
  return `
    ${r(468, Y(188), 64, 46, 1.5, '#c99766')}
    <rect x="472" y="${Y(184)}" width="56" height="38" fill="#f6ead8" stroke="${O}" stroke-width=".35"/>
    <path d="M472 ${Y(152)} Q486 ${Y(172)} 498 ${Y(160)} T528 ${Y(166)} V${Y(146)} H472 Z" fill="#b9d9a7"/>
    <circle cx="514" cy="${Y(176)}" r="3.5" fill="#f3d27a"/>
    <line x1="510" y1="${VIEW.y}" x2="510" y2="${Y(178)}" stroke="${O}" stroke-width=".6"/>
    <path d="M497 ${Y(164)} L503 ${Y(178)} H517 L523 ${Y(164)} Z" fill="#e08a62" stroke="${O}" stroke-width=".5"/>
    <ellipse cx="510" cy="${Y(163.5)}" rx="5" ry="1.4" fill="#fff1c4"/>
    <path d="M420 ${FLOOR + 3} H604 L614 ${FLOOR + 20} H408 Z" fill="#e6a985" stroke="${O}" stroke-width=".5"/>
    <path d="M424 ${FLOOR + 7} H602 M418 ${FLOOR + 15} H608" stroke="#f3cdb0" stroke-width="1.6"/>
    ${chair(410, 1)}${chair(568, -1)}
    ${r(455, Y(72), 4.5, 72, 1, wood)}${r(561, Y(72), 4.5, 72, 1, wood)}
    ${r(452, Y(73), 116, 5, 0.8, woodL)}
    ${r(446, Y(77), 128, 4.2, 1.5, wood)}
    <path d="M488 ${Y(77)} q12 0 13 -8 h-26 q1 8 13 8 Z" fill="#f8f0e4" stroke="${O}" stroke-width=".45"/>
    <circle cx="483" cy="${Y(86)}" r="4" fill="#e3806c" stroke="${O}" stroke-width=".4"/>
    <circle cx="491" cy="${Y(86.5)}" r="4.2" fill="#f3d27a" stroke="${O}" stroke-width=".4"/>
    <circle cx="487" cy="${Y(91)}" r="3.6" fill="#a9c6a2" stroke="${O}" stroke-width=".4"/>
    <path d="M543 ${Y(77)} h8 l-1 -12 h-6 Z" fill="#bcd7e8" stroke="${O}" stroke-width=".4"/>
    <path d="M547 ${Y(89)} q-7 -6 -4 -14 M547 ${Y(89)} q6 -7 3 -14 M547 ${Y(89)} v-16" fill="none" stroke="#8fb088" stroke-width=".8"/>
    <circle cx="541" cy="${Y(101)}" r="2.4" fill="#f1c3b8" stroke="${O}" stroke-width=".3"/>
    <circle cx="547" cy="${Y(106)}" r="2.6" fill="#e3806c" stroke="${O}" stroke-width=".3"/>
    <circle cx="553" cy="${Y(100)}" r="2.2" fill="#f3d27a" stroke="${O}" stroke-width=".3"/>`;
}

// Little "3 ✓ · 2 ☆" tag on a drawer/door: what's inside.
function badge(c, xRight, y) {
  if (!c || (!c.have && !c.want)) return '';
  const label = `${c.have ? c.have + ' ✓' : ''}${c.have && c.want ? ' · ' : ''}${c.want ? c.want + ' ☆' : ''}`;
  const w = label.length * 1.55 + 2;
  return `<g transform="translate(${xRight} ${y})"><rect x="${-w}" y="-0.2" width="${w}" height="4.6" rx="2.3" fill="#fffdf9" opacity=".92"/><text x="-1" y="3.4" font-size="3.3" text-anchor="end" fill="${O}" font-weight="600">${label}</text></g>`;
}

function basePieces(counts) {
  const drawer = (id, x, w) => `<g class="drawer-front" data-action="open-drawer" data-drawer="${id}" role="button" tabindex="0" aria-label="Open the ${esc(CONTAINERS[id].label.toLowerCase())}">
      ${r(x, Y(88), w, 15, 1.5, SAGE)}${handleH(x + w / 2 - 7, Y(88) + 6.6)}${badge(counts[id], x + w - 3, Y(88) + 3)}</g>`;
  const cab = (id, x, w, doors) => {
    let s = `<g class="cab-front" data-action="open-drawer" data-drawer="${id}" role="button" tabindex="0" aria-label="Open the ${esc(CONTAINERS[id].label.toLowerCase())}">`;
    const dw = w / doors;
    for (let i = 0; i < doors; i++) {
      s += r(x + i * dw + 0.4, Y(71), dw - 0.8, 64, 1.5, SAGE);
      s += handleV(doors === 1 || i % 2 === 0 ? x + (i + 1) * dw - 4 : x + i * dw + 2.4, Y(71) + 5);
    }
    return s + badge(counts[id], x + w - 2, Y(71) + 3) + '</g>';
  };
  return `
    <rect x="0" y="${Y(6)}" width="402" height="6" fill="#cdbfae"/>
    ${r(0, Y(COUNTER) + 3.5, 120, COUNTER - 9.5, 0, CARCASS)}
    ${drawer('drawer-utensils', 2, 57)}${drawer('drawer-gadgets', 61, 57)}
    ${cab('cab-pots', 2, 116, 2)}
    ${r(180, Y(COUNTER) + 3.5, 150, COUNTER - 9.5, 0, CARCASS)}
    ${drawer('drawer-cutlery', 182, 56)}
    ${cab('cab-baking', 182, 56, 1)}
    ${r(240, Y(88), 88, 15, 1.5, SAGE)}
    ${r(240.4, Y(71), 43.2, 64, 1.5, SAGE)}${r(284.4, Y(71), 43.2, 64, 1.5, SAGE)}
    ${handleV(279.6, Y(66))}${handleV(286.8, Y(66))}
    ${r(330, Y(COUNTER) + 3.5, 72, COUNTER - 9.5, 0, CARCASS)}
    ${r(331, Y(88), 58.5, 81.5, 1.5, SAGE)}${handleH(350, Y(84), 20)}
    <circle cx="383" cy="${Y(85)}" r=".9" fill="#a6d38f" stroke="${O}" stroke-width=".25"/>
    ${r(390.5, Y(88), 9.5, 81.5, 1.2, SAGE)}
    ${r(-1, Y(COUNTER), 122, 4, 1.2, WOOD)}${r(179, Y(COUNTER), 152, 4, 1.2, WOOD)}${r(329, Y(COUNTER), 74, 4, 1.2, WOOD)}`;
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
  const shelf = rowAcross(at('shelf'), [[5, 116]], 2.5, n => Y(SHELF) - dims(n)[1]);
  spill(shelf.overflow, 'cab-pots');
  // Rail: items hang from hooks.
  const rail = rowAcross(at('rail'), [[8, 90]], 2.5, () => Y(RAIL) + 0.5);
  spill(rail.overflow, 'cab-baking');
  // Knife strip: knives hang point up, the magnet holding the blade a little below the tip.
  const strip = rowAcross(at('knife-strip'), [[188, 238]], 2.5, () => Y(STRIP) - 8, { flip: true });
  spill(strip.overflow, 'drawer-gadgets');

  // Counter: boards lean at the back; everything else stands in a row along the free stretches.
  const boards = at('counter').filter(n => /cutting-board|board-for/.test(n.id));
  const standing = at('counter').filter(n => !boards.includes(n));
  let back = '';
  [4, 186, 336].forEach((x, i) => {
    const b = boards[i];
    if (b) back += `<g transform="rotate(-4 ${x} ${Y(COUNTER)})">${itemSVG(b, x, Y(COUNTER) - dims(b)[1])}</g>`;
  });
  spill(boards.slice(3), 'cab-pots');
  const counter = rowAcross(standing, [[4, 96], [184, 258], [314, 328], [334, 400]], 2.5, n => Y(COUNTER) - dims(n)[1]);
  spill(counter.overflow, 'cab-appliances');

  // Crock: tools stand in a pot at the right end of the prep counter.
  const crockItems = at('crock').slice(0, 4);
  spill(at('crock').slice(4), 'drawer-utensils');
  const crockX = 101, crockW = 13, crockH = 15;
  let crock = '';
  crockItems.forEach((n, i) => {
    const [w, h] = dims(n);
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
  const stoveX = [121, 140, 154];
  stoveItems.forEach((n, i) => {
    const [, h] = dims(n);
    stove += itemSVG(n, stoveX[i], Y(COUNTER) - 1.2 - h + (i === 1 ? -3 : 0));
  });

  // What's inside each drawer, cabinet and the fridge (including spill-over).
  const contents = {}, counts = {};
  for (const id of Object.keys(CONTAINERS)) {
    const list = [...at(id), ...(overflowTo[id] || [])];
    contents[id] = list;
    counts[id] = { have: list.filter(n => n.status === 'have').length, want: list.filter(n => n.status === 'want').length };
  }

  const strip0 = needs.find(n => n.id === 'magnetic-knife-strip');
  const stripGhost = strip0 && strip0.status !== 'have' ? 'filter="url(#ghost)"' : '';

  const scene = `<svg class="kitchen-svg" viewBox="${VIEW.x} ${VIEW.y} ${VIEW.w} ${VIEW.h}" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="Kitchen">
    <defs>
      <filter id="ghost" color-interpolation-filters="sRGB">
        <feColorMatrix type="matrix" values="0 0 0 0 .42  0 0 0 0 .37  0 0 0 0 .33  0 0 0 .26 0"/>
      </filter>
    </defs>
    ${roomBack()}
    ${fridgePiece(counts)}
    ${larderPiece(counts)}
    ${windowPiece()}
    ${shelfPiece()}
    ${hoodPiece()}
    ${wallCabinets()}
    ${shelf.svg}${rail.svg}
    <g ${stripGhost}>${r(186, Y(STRIP) - 1.6, 54, 2.6, 1.2, '#5e5049')}</g>
    ${strip.svg}
    ${back}
    ${basePieces(counts)}
    ${stovePiece()}
    ${sinkPiece()}
    ${stove}
    ${counter.svg}
    ${crock}
    ${tableCorner()}
  </svg>`;

  const have = shown.filter(n => n.status === 'have').length;
  const z = ui.zoom || 1;
  return `<div class="kitchen-page">
    <div class="kitchen-legend">
      <span><b class="dot have"></b> ${have} you have</span>
      <span><b class="dot want"></b> ${shown.length - have} on the wishlist (grey)</span>
      <span class="muted small grow">Tap anything to open it. Drawers, cabinets and the fridge open too.</span>
      <span class="zoom-btns">
        <button class="btn icon" data-action="kzoom" data-v="-1" aria-label="Zoom out" ${z <= 1 ? 'disabled' : ''}>−</button>
        <button class="btn icon" data-action="kzoom" data-v="1" aria-label="Zoom in" ${z >= 2.5 ? 'disabled' : ''}>＋</button>
      </span>
    </div>
    <div class="scene-wrap ${ui.openDrawer ? 'zoomed' : ''} ${ui.cam ? 'locked' : ''}" data-scroll="kitchen" style="--ar: ${VIEW.w} / ${VIEW.h}; --z: ${z}">
      <div class="cam" ${ui.cam ? `style="transform:${ui.cam}"` : ''}>${scene}</div>
      ${ui.openDrawer ? containerViewHTML(ui.openDrawer, contents[ui.openDrawer], ui.calm) : ''}
    </div>
  </div>`;
}

// ---------------------------------------------------------------- looking inside

const GHOST_DEF = `<defs><filter id="ghost2" color-interpolation-filters="sRGB"><feColorMatrix type="matrix" values="0 0 0 0 .42  0 0 0 0 .37  0 0 0 0 .33  0 0 0 .28 0"/></filter></defs>`;

function containerViewHTML(id, list, calm) {
  const c = CONTAINERS[id];
  const packed = c.kind === 'drawer' ? drawerSVG(c, list) : c.kind === 'fridge' ? fridgeSVG(c, list) : cabinetSVG(c, list);
  const empty = c.kind === 'fridge'
    ? 'Nothing kept in the fridge yet. Set an item\'s spot to "Fridge" to see it here.'
    : 'Empty for now.';
  return `<div class="drawer-view ${calm ? 'calm' : ''} kind-${c.kind}" role="dialog" aria-label="${esc(c.label)}">
    <div class="drawer-bar">
      <button class="btn" data-action="close-drawer">← Kitchen</button>
      <strong>${esc(c.label)}</strong>
    </div>
    ${packed.svg}
    ${packed.notFit.length ? `<p class="small muted center">No room left in here: ${packed.notFit.map(n => `<a href="#/kitchen/${encodeURIComponent(n.id)}">${esc(n.name)}</a>`).join(', ')}</p>` : ''}
    ${list.length ? '' : `<p class="muted center small">${empty}</p>`}
  </div>`;
}

// Drawer from above: long tools lie head-to-toe (heads beside handles), short ones share a column.
function packTop(list, W, L) {
  const items = list.map(n => ({ n, d: dims(n, true) })).filter(it => it.d[0] > 0).sort((a, b) => b.d[1] - a.d[1]);
  const placed = [], notFit = [], cols = [];
  let edge = 0, prevLong = null, flip = false;
  for (const it of items) {
    const [w, l] = it.d;
    if (l > L - 1) { notFit.push(it.n); continue; }
    if (l > (L - 2) / 2) {
      const overlap = prevLong && prevLong.w <= 15 && w <= 15;
      const x = overlap ? prevLong.x + (prevLong.w > 6 ? prevLong.w * 0.52 : prevLong.w) + 0.9 : edge + 1.2;
      if (x + w > W - 0.8) { notFit.push(it.n); continue; }
      placed.push({ n: it.n, x, y: (L - l) / 2, flip });
      prevLong = { x, w };
      flip = !flip;
      edge = Math.max(edge, x + w);
    } else {
      let col = cols.find(c => c.used + l + 1 <= L - 0.5 && w <= c.w + 1.5);
      if (!col) {
        const x = edge + 1.2;
        if (x + w > W - 0.8) { notFit.push(it.n); continue; }
        col = { x, w, used: 1 };
        cols.push(col);
        edge = x + w;
      }
      placed.push({ n: it.n, x: col.x + Math.max(0, (col.w - w) / 2), y: col.used, flip: false });
      col.used += l + 1;
    }
  }
  return { placed, notFit };
}

function drawerSVG(c, list) {
  const { w: W, l: L } = c.inner;
  const pad = 3.5;
  const { placed, notFit } = packTop(list, W, L);
  const tools = placed.map(p => itemSVG(p.n, p.x, p.y, { top: true, flip: p.flip, filter: 'ghost2' })).join('');
  const lines = [12, 24, 36].map(y => `<rect x="0.5" y="${y}" width="${W - 1}" height=".35" fill="#e6d6bf"/>`).join('');
  return {
    notFit,
    svg: `<svg class="drawer-svg" viewBox="${-pad} ${-pad} ${W + pad * 2} ${L + pad * 2}" xmlns="http://www.w3.org/2000/svg">${GHOST_DEF}
      <rect x="${-pad}" y="${-pad}" width="${W + pad * 2}" height="${L + pad * 2}" rx="3" fill="#c99766" stroke="${O}" stroke-width=".5"/>
      <rect x="0" y="0" width="${W}" height="${L}" rx="1.5" fill="#f3e6d3" stroke="${O}" stroke-width=".4"/>
      ${lines}${tools}</svg>`,
  };
}

// Cabinet/fridge from the front: rows from the bottom up, each as tall as its tallest item,
// with a shelf above. Each shelf has a front and a back row (drawn a little higher, behind),
// and flat things (baking trays, pans) stack on each other.
function packFront(list, W, H) {
  const items = list.map(n => ({ n, d: dims(n) })).filter(it => it.d[0] > 0)
    .sort((a, b) => b.d[1] - a.d[1] || b.d[0] - a.d[0]);
  const rows = [], placed = [], notFit = [];
  let used = 0;
  const tryRow = (row, n, w, h) => {
    for (const lane of row.lanes) {
      const lift = lane.back ? 2.5 : 0;
      if (h + lift > row.h) continue;
      if (h <= 12) {
        const pile = lane.piles.find(p => p.flat && p.top + h + lift <= row.h && w <= p.w + 3 && w >= p.w * 0.45);
        if (pile) {
          placed.push({ n, x: pile.x + (pile.w - w) / 2, y: row.bottom - lift - pile.top - h, back: lane.back });
          pile.top += h + 0.3;
          return true;
        }
      }
      if (lane.x + w <= W - 1) {
        placed.push({ n, x: lane.x, y: row.bottom - lift - h, back: lane.back });
        lane.piles.push({ x: lane.x, w, top: h + 0.3, flat: h <= 12 });
        lane.x += w + 1.5;
        return true;
      }
    }
    return false;
  };
  for (const it of items) {
    const [w, h] = it.d;
    if (rows.some(row => tryRow(row, it.n, w, h))) continue;
    const gap = rows.length ? 2.6 : 0;
    if (used + gap + h > H || w > W - 1) { notFit.push(it.n); continue; }
    const row = { bottom: H - used - gap, h, lanes: [{ x: 1, piles: [], back: false }, { x: 5, piles: [], back: true }] };
    rows.push(row);
    used += gap + h;
    tryRow(row, it.n, w, h);
  }
  placed.sort((a, b) => Number(b.back) - Number(a.back));      // back row first, front row over it
  const shelves = rows.map(row => row.bottom - row.h - 2.2).filter(y => y > 3);
  return { placed, notFit, shelves, freeTop: H - used - (rows.length ? 2.6 : 0) };
}

// Food filling the space nobody's things use: muted, not clickable, just to make it feel lived-in.
const dr = (x, y, w, h, rx, fill) => `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${rx}" fill="${fill}" stroke="${O}" stroke-width=".35"/>`;
const jar = (fill, h) => [10, h, (x, y) => dr(x, y + 2.5, 10, h - 2.5, 2, '#eef6f6') + `<rect x="${x + 0.6}" y="${y + h * 0.35}" width="8.8" height="${h * 0.62}" rx="1.6" fill="${fill}"/>` + dr(x + 0.5, y, 9, 3, 1, '#c99766')];
const DECOR = {
  larder: [
    jar('#f3d27a', 22), jar('#fffaf0', 18), [19, 28, (x, y) => dr(x, y, 19, 28, 1, '#e08a62') + dr(x + 3, y + 5, 13, 9, 4, '#fff6e5')],
    jar('#e3a36c', 16), [7.5, 11, (x, y) => dr(x, y, 7.5, 11, 1.5, '#cfd5d8') + `<rect x="${x}" y="${y + 3}" width="7.5" height="5" fill="#a9c6a2"/>`],
    [7, 28, (x, y) => dr(x + 2.3, y, 2.4, 6, 0.6, '#5e7d52') + dr(x, y + 5, 7, 23, 2, '#cdb94f')],
    [14, 20, (x, y) => dr(x, y + 2, 14, 18, 2.5, '#f6ecd9') + `<text x="${x + 7}" y="${y + 13}" font-size="4" text-anchor="middle" fill="${O}">flour</text>`],
  ],
  fridge: [
    [7, 20, (x, y) => `<path d="M${x} ${y + 4} L${x + 3.5} ${y} L${x + 7} ${y + 4} V${y + 20} H${x} Z" fill="#fffdf8" stroke="${O}" stroke-width=".35"/><rect x="${x}" y="${y + 9}" width="7" height="5" fill="#bcd7e8"/>`],
    [6, 7, (x, y) => dr(x, y, 6, 7, 1.2, '#f1c3b8')], [6, 7, (x, y) => dr(x, y, 6, 7, 1.2, '#fff6e5')],
    [14, 6, (x, y) => dr(x, y + 1.5, 14, 4.5, 1, '#d9c7a7') + [2.5, 7, 11.5].map(cx => `<ellipse cx="${x + cx}" cy="${y + 1.8}" rx="1.8" ry="1.6" fill="#fffaf0" stroke="${O}" stroke-width=".3"/>`).join('')],
    [7, 9, (x, y) => dr(x, y + 2, 7, 7, 1.5, '#e3806c') + dr(x + 0.3, y, 6.4, 2.5, 0.8, '#fffdf8')],
    [12, 6, (x, y) => `<path d="M${x} ${y + 6} L${x + 12} ${y + 6} L${x + 12} ${y + 1} Z" fill="#f3d27a" stroke="${O}" stroke-width=".35"/>`],
    [7, 24, (x, y) => dr(x + 2, y, 3, 4, 0.8, '#5e7d52') + dr(x, y + 3.5, 7, 20.5, 2.5, '#f0a35e')],
  ],
};
function decorFill(kind, W, bottom, shelfH) {
  let s = '';
  const set = DECOR[kind];
  for (let k = 0, base = bottom; base - shelfH >= 2; k++, base -= shelfH + 1.6) {
    let x = 2, i = k * 3;
    while (true) {
      const [w, h, draw] = set[i % set.length];
      if (x + w > W - 2) break;
      if (h <= shelfH - 2) s += draw(x, base - h);
      x += w + 2;
      i++;
    }
    if (base - shelfH - 1.6 > 2) s += `<rect x="0" y="${base - shelfH - 1.6}" width="${W}" height="1.6" fill="#e6d3b8" stroke="${O}" stroke-width=".35"/>`;
  }
  return `<g class="decor">${s}</g>`;
}

const frontItems = placed => placed.map(p => {
  const svg = itemSVG(p.n, p.x, p.y, { filter: 'ghost2' });
  return p.back ? `<g class="back-row">${svg}</g>` : svg;
}).join('');

function cabinetSVG(c, list) {
  const { w: W, h: H } = c.inner;
  const { placed, notFit, shelves, freeTop } = packFront(list, W, H);
  const decor = c.pantry ? decorFill('larder', W, freeTop - 0.5, 32) : '';
  const D = Math.min(W / c.doors * 0.3, 16);          // how far the open doors stick out
  const door = (side) => {
    const x0 = side < 0 ? -2 : W + 2, x1 = x0 + side * D;
    return `<path d="M${x0} -2 L${x1} -7 L${x1} ${H + 7} L${x0} ${H + 2} Z" fill="${SAGE}" stroke="${O}" stroke-width=".5"/>
      <path d="M${x1 - side * 2.5} ${H / 2 - 6} v12" stroke="${SAGE_D}" stroke-width="1.4" stroke-linecap="round"/>`;
  };
  const items = frontItems(placed);
  const planks = shelves.map(y => `<rect x="0" y="${y}" width="${W}" height="1.6" fill="#e6d3b8" stroke="${O}" stroke-width=".35"/>`).join('');
  const x0 = -2 - D - 2, w0 = W + 2 * D + 8;
  return {
    notFit,
    svg: `<svg class="drawer-svg" viewBox="${x0} -9 ${w0} ${H + 18}" xmlns="http://www.w3.org/2000/svg">${GHOST_DEF}
      ${door(-1)}${c.doors === 2 ? door(1) : ''}
      <rect x="-2" y="-2" width="${W + 4}" height="${H + 4}" rx="1.5" fill="${CARCASS}" stroke="${O}" stroke-width=".5"/>
      <rect x="0" y="0" width="${W}" height="${H}" fill="#f1e5d3" stroke="${O}" stroke-width=".35"/>
      ${decor}${planks}${items}</svg>`,
  };
}

function fridgeSVG(c, list) {
  const { w: W, h: H } = c.inner;
  const crisper = 20;
  const { placed, notFit, shelves, freeTop } = packFront(list, W, H - crisper - 2);
  const decor = decorFill('fridge', W, freeTop - 0.5, 26);
  const D = 18;
  // the open door, hinged on the left, with bins of decoration
  const top = u => -2 - 6 * u / D, bot = u => H + 2 + 6 * u / D;
  const pt = (u, v) => [-2 - u, top(u) + (bot(u) - top(u)) * v];
  const quad = (u0, u1, v0, v1, fill) => {
    const ps = [pt(u0, v0), pt(u1, v0), pt(u1, v1), pt(u0, v1)].map(p => p.map(n => n.toFixed(2)).join(' ')).join(' L');
    return `<path d="M${ps} Z" fill="${fill}" stroke="${O}" stroke-width=".35"/>`;
  };
  let doorDeco = quad(0, D, 0, 1, '#fbf8f2');
  [[0.2, '#e3806c'], [0.47, '#f3d27a'], [0.74, '#a9c6a2']].forEach(([v, col]) => {
    const [bx, by] = pt(D / 2, v);
    doorDeco += `<rect x="${bx - 2}" y="${by - 9}" width="4" height="9" rx="1.4" fill="${col}" stroke="${O}" stroke-width=".3"/>`;
    doorDeco += quad(2, D - 2, v, v + 0.05, 'rgba(226,241,243,.85)');
  });
  const items = frontItems(placed);
  const planks = shelves.map(y => `<rect x="0" y="${y}" width="${W}" height="1.2" fill="#e2f1f3" stroke="${O}" stroke-width=".3"/>`).join('');
  const cy = H - crisper;
  const veg = `<circle cx="10" cy="${cy + 13}" r="4" fill="#e3806c" stroke="${O}" stroke-width=".3"/>
    <circle cx="17" cy="${cy + 14}" r="3.5" fill="#e3806c" stroke="${O}" stroke-width=".3"/>
    <ellipse cx="44" cy="${cy + 12}" rx="9" ry="5.5" fill="#a9c6a2" stroke="${O}" stroke-width=".3"/>
    <path d="M30 ${cy + 16} l12 -7 l1 2 Z" fill="#f0a35e" stroke="${O}" stroke-width=".3"/>`;
  return {
    notFit,
    svg: `<svg class="drawer-svg" viewBox="${-2 - D - 3} -10 ${W + D + 9} ${H + 20}" xmlns="http://www.w3.org/2000/svg">${GHOST_DEF}
      ${doorDeco}
      <rect x="-2" y="-2" width="${W + 4}" height="${H + 4}" rx="3" fill="#f4efe7" stroke="${O}" stroke-width=".5"/>
      <rect x="0" y="0" width="${W}" height="${H}" rx="1.5" fill="#f3f9fb" stroke="${O}" stroke-width=".35"/>
      <ellipse cx="${W / 2}" cy="3" rx="6" ry="1.4" fill="#fff6cf"/>
      ${decor}${planks}${items}
      ${veg}
      <rect x="1" y="${cy}" width="${W - 2}" height="${crisper - 1}" rx="1.5" fill="rgba(226,241,243,.55)" stroke="${O}" stroke-width=".35"/>
      <rect x="0" y="${cy - 1.5}" width="${W}" height="1.2" fill="#e2f1f3" stroke="${O}" stroke-width=".3"/></svg>`,
  };
}

// Big picture of one item for its pop-up: its photo, else its drawing, else its emoji.
export function previewHTML(n) {
  const photo = photoFor(n);
  if (photo) return `<img src="${esc(photo)}" alt="" referrerpolicy="no-referrer">`;
  const art = artFor(n, false);
  if (art) {
    const p = Math.max(art.w, art.h) * 0.08;
    return `<svg viewBox="${-p} ${-p} ${art.w + 2 * p} ${art.h + 2 * p}" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">${art.draw()}</svg>`;
  }
  return `<span class="kpop-emoji">${esc(n.icon || '📦')}</span>`;
}

// Camera: zoom so the drawer/door fills the view. Returns a CSS transform for .cam.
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
