// Hand-made flat illustrations, drawn in centimetres so everything is to scale.
// FRONT[id] = { w, h, draw() }  -> seen from the front, box (0,0)-(w,h), y grows downwards
// TOP[id]   = { w, l, draw() }  -> seen from above (inside a drawer), handle towards the bottom
// Anything without a drawing falls back to a soft box with its emoji.

const O = '#5b4636';
const C = {
  steel: '#e3e6e8', steelD: '#b9c0c5', black: '#4d4644', blackL: '#6a625f', wood: '#ddae78', woodD: '#c28b57',
  cream: '#fbf3e7', terra: '#e08a62', sage: '#a9c6a2', sageD: '#8fb088', blue: '#bcd7e8', red: '#e3806c',
  yellow: '#f3d27a', handle: '#6e4f3b', white: '#fffdf8', glass: '#e2f1f3', olive: '#cdb94f', pink: '#f1c3b8',
};

const sw = 0.45;
const path = (d, fill, w = sw, extra = '') =>
  `<path d="${d}" fill="${fill}" stroke="${O}" stroke-width="${w}" stroke-linejoin="round" stroke-linecap="round" ${extra}/>`;
const rect = (x, y, w, h, r, fill, s = sw) =>
  `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${r}" fill="${fill}" stroke="${O}" stroke-width="${s}"/>`;
const circ = (cx, cy, r, fill, s = sw) => `<circle cx="${cx}" cy="${cy}" r="${r}" fill="${fill}" stroke="${O}" stroke-width="${s}"/>`;
const ell = (cx, cy, rx, ry, fill, s = sw) => `<ellipse cx="${cx}" cy="${cy}" rx="${rx}" ry="${ry}" fill="${fill}" stroke="${O}" stroke-width="${s}"/>`;
const line = (x1, y1, x2, y2, s = sw, color = O) =>
  `<line x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}" stroke="${color}" stroke-width="${s}" stroke-linecap="round"/>`;
const shine = (x, y, h) => line(x, y, x, y + h, 0.5, 'rgba(255,255,255,.75)');

// ---------------------------------------------------------------- knives (hanging, handle up)

function knife(w, h, hl, kind) {
  const b0 = hl + 1.2;
  const L = h - b0;
  let blade;
  if (kind === 'paring') blade = `M0.4 ${b0} H${w} L${w * 0.85} ${b0 + L * 0.7} Q${w * 0.45} ${h} 0.4 ${h} Z`;
  else if (kind === 'santoku') blade = `M0.4 ${b0} H${w} V${b0 + L * 0.72} Q${w} ${h} ${w * 0.2} ${h} L0.4 ${h - 1.5} Z`;
  else if (kind === 'boning') blade = `M0.4 ${b0} H${w} Q${w * 0.55} ${b0 + L * 0.6} ${w * 0.45} ${h} L0.4 ${h - 0.5} Z`;
  else if (kind === 'bread') {
    let teeth = '';
    for (let y = b0 + 1; y < h - 2; y += 1.6) teeth += ` L${w - 0.5} ${y + 0.8} L${w} ${y + 1.6}`;
    blade = `M0.4 ${b0} H${w}${teeth} L${w * 0.6} ${h} L0.4 ${h} Z`;
  } else blade = `M0.4 ${b0} H${w} L${w * 0.95} ${b0 + L * 0.55} Q${w * 0.7} ${h - 1} 0.4 ${h} Z`;
  return path(blade, C.steel) + shine(1.3, b0 + 1.5, L * 0.5) +
    rect(0, hl - 0.2, Math.min(w, 3.6), 1.6, 0.5, C.steelD) +
    rect(0.3, 0, 2.6, hl, 1.2, kind === 'bread' ? C.woodD : C.black) +
    circ(1.6, hl * 0.3, 0.35, C.steel, 0.3) + circ(1.6, hl * 0.65, 0.35, C.steel, 0.3);
}

// ---------------------------------------------------------------- pans and pots (front view)

function pan(bw, bh, hl, body, rim, handleCol, lift = 2.5) {
  const y0 = lift + 1;
  return `<g transform="translate(${bw - 1} ${y0 + 0.8}) rotate(-7)">${rect(0, -1.1, hl, 2.3, 1.1, handleCol)}</g>` +
    path(`M0 ${y0} H${bw} L${bw - 2} ${y0 + bh} Q${bw / 2} ${y0 + bh + 0.8} 2 ${y0 + bh} Z`, body) +
    rect(-0.4, y0 - 0.8, bw + 0.8, 1.3, 0.6, rim);
}

function pot(bw, bh, opts) {
  const { body, lid = C.steel, knob = C.black, sideHandles = true, longHandle = 0, lidH = 3 } = opts;
  const x0 = sideHandles ? 2.5 : 0;
  let s = '';
  if (sideHandles) s += rect(0, lidH + 2, 4, 2.4, 1.2, opts.handleCol || C.steelD) + rect(x0 + bw - 1.5, lidH + 2, 4, 2.4, 1.2, opts.handleCol || C.steelD);
  if (longHandle) s += `<g transform="translate(${x0 + bw - 1} ${lidH + 2.5}) rotate(-6)">${rect(0, -1.1, longHandle, 2.3, 1.1, opts.handleCol || C.black)}</g>`;
  s += rect(x0, lidH, bw, bh, 2.5, body) + shine(x0 + 2, lidH + 2, bh * 0.55);
  s += path(`M${x0 - 0.5} ${lidH + 0.3} Q${x0 + bw / 2} ${-0.6} ${x0 + bw + 0.5} ${lidH + 0.3} Z`, lid);
  s += rect(x0 + bw / 2 - 2, -1.6, 4, 1.8, 0.9, knob);
  return s;
}

// ---------------------------------------------------------------- the drawings

export const FRONT = {
  'chef-s-knife': { w: 5, h: 33, draw: () => knife(5, 33, 12, 'chef') },
  'paring-knife': { w: 3.2, h: 21, draw: () => knife(3.2, 21, 10, 'paring') },
  'bread-knife': { w: 4, h: 35, draw: () => knife(4, 35, 12, 'bread') },
  'santoku-or-nakiri': { w: 5.2, h: 30, draw: () => knife(5.2, 30, 12, 'santoku') },
  'boning-knife': { w: 3, h: 29, draw: () => knife(3, 29, 12, 'boning') },
  'honing-rod': {
    w: 4, h: 38, draw: () => rect(0.4, 0, 3.2, 12, 1.4, C.black) + rect(0, 12, 4, 1.2, 0.5, C.steelD) +
      rect(1.3, 13.2, 1.4, 24.6, 0.7, C.steelD) + shine(1.8, 15, 18),
  },
  'magnetic-knife-strip': { w: 0, h: 0, draw: () => '' },   // the strip itself is drawn by the scene

  'non-stick-pan-28-cm': { w: 47, h: 9, draw: () => pan(28, 4.5, 19, C.black, C.blackL, C.black) },
  'stainless-steel-frying-pan': { w: 47, h: 9, draw: () => pan(28, 4.5, 19, C.steel, C.steelD, C.steelD) },
  'cast-iron-pan': {
    w: 40, h: 8, draw: () => pan(26, 4.5, 13, C.black, C.black, C.black, 1.5) + ell(39, 4, 1.3, 1, 'none', 0.5),
  },
  'carbon-steel-wok': {
    w: 54, h: 12, draw: () => `<g transform="translate(31 3) rotate(-5)">${rect(0, -1.1, 23, 2.3, 1.1, C.wood)}</g>` +
      path('M0 3 H33 Q30 12.5 16.5 12.5 Q3 12.5 0 3 Z', C.blackL) + rect(-0.4, 2.2, 33.8, 1.3, 0.6, C.black),
  },
  'paellera': {
    w: 46, h: 6, draw: () => ell(2.2, 2.6, 2.2, 1.6, 'none', 0.8) + ell(43.8, 2.6, 2.2, 1.6, 'none', 0.8) +
      path('M3 2 H43 L41.5 5.5 H4.5 Z', '#c9cfd3') + rect(2.6, 1.3, 40.8, 1.2, 0.6, C.steelD) +
      ell(15, 1.2, 2.2, 0.8, C.yellow, 0.3) + ell(27, 1.1, 2.6, 0.9, C.red, 0.3),
  },
  'saucepan-2-l': { w: 38, h: 15, draw: () => pot(16, 11, { body: C.steel, sideHandles: false, longHandle: 20, lidH: 3.5 }) },
  'enamelled-dutch-oven': {
    w: 32, h: 19, draw: () => pot(27, 14, { body: C.sage, lid: C.sage, knob: C.yellow, handleCol: C.sageD, lidH: 4 }),
  },
  'stockpot-6-8-l': { w: 32, h: 26, draw: () => pot(27, 22, { body: C.steel, lidH: 4 }) },

  'kettle': {
    w: 22, h: 24, draw: () =>
      path('M5 8 Q1 6 0 2', 'none', 1.6) + path('M5 8 Q1 6 0 2', 'none', 0.6, `stroke="${C.cream}"`) +
      path('M4 23 Q2 9 11 8 Q20 9 18 23 Z', C.cream) + shine(7, 11, 7) +
      path('M6 7 Q11 -2 16 7', 'none', 1.8) + rect(9.5, 5.8, 3, 2, 1, C.terra) + rect(3, 22, 16, 2, 1, C.terra),
  },
  'toaster': {
    w: 28, h: 19, draw: () => rect(0, 3, 28, 15, 5, C.pink) + rect(5, 1.8, 7, 2.4, 1.1, C.blackL) +
      rect(16, 1.8, 7, 2.4, 1.1, C.blackL) + rect(26, 9, 3, 2, 1, C.cream) + shine(3, 7, 7) +
      rect(3, 17.6, 3, 1.4, 0.6, C.blackL) + rect(22, 17.6, 3, 1.4, 0.6, C.blackL),
  },
  'moka-pot-or-espresso-machine': {
    w: 27, h: 33, draw: () => rect(1, 0, 25, 8, 2.5, C.steel) + rect(2, 7, 23, 22, 2, C.steel) +
      circ(8, 13, 1.4, C.terra) + circ(13, 13, 1.4, C.sage) + circ(18, 13, 2.2, C.white) + line(18, 13, 19.2, 12, 0.4) +
      rect(9, 17, 9, 2.6, 1, C.steelD) + rect(16, 17.6, 9, 1.6, 0.8, C.black) +
      path('M10 22 H16 V25.5 Q13 27 10 25.5 Z', C.white) + rect(4, 28.5, 19, 2.4, 1, C.steelD) + rect(0, 30.6, 27, 2.4, 1, C.blackL),
  },
  'air-fryer': {
    w: 27, h: 32, draw: () => rect(0, 0, 27, 32, 9, C.cream) + rect(5, 4, 17, 5, 2, C.blackL) +
      circ(10, 6.5, 0.8, C.yellow, 0.3) + line(2, 15, 25, 15, 0.5) + rect(8, 19, 11, 3, 1.5, C.black) + shine(3.5, 12, 12),
  },
  'stand-mixer': {
    w: 37, h: 36, draw: () => rect(0, 31, 37, 5, 2.5, C.terra) + rect(25, 8, 10, 24, 4, C.terra) +
      path('M7 20 H25 L23 31 H9 Z', C.steel) + line(16, 14, 16, 25, 0.9, C.steelD) +
      rect(2, 4, 34, 11, 5.5, C.terra) + circ(30, 9.5, 1.3, C.cream) + shine(5, 7, 3),
  },
  'bread-box': {
    w: 38, h: 20, draw: () => path('M0 20 V8 Q0 1 8 1 H30 Q38 1 38 8 V20 Z', C.wood) +
      path('M3 20 V9 Q3 4 9 4 H29 Q35 4 35 9 V20', 'none', 0.4) + rect(15, 13, 8, 2, 1, C.woodD) +
      line(5, 9, 33, 9, 0.3) + line(4, 12, 34, 12, 0.3),
  },
  'digital-kitchen-scale': {
    w: 20, h: 4.5, draw: () => rect(0, 1.5, 20, 3, 1.2, C.white) + rect(5, 2.2, 10, 1.6, 0.6, C.blackL) +
      rect(-0.3, 0.5, 20.6, 1.3, 0.6, C.steelD),
  },
  'mortar-and-pestle-mortero': {
    w: 14, h: 15, draw: () => `<g transform="rotate(18 8 5)">${rect(6.5, -1, 3, 13, 1.5, C.woodD)}</g>` +
      path('M0 6 H14 Q14 13 9.5 14 H4.5 Q0 13 0 6 Z', '#d8d1c8') + rect(-0.3, 5.3, 14.6, 1.4, 0.7, '#c7bfb5') + rect(3, 14, 8, 1, 0.5, '#c7bfb5'),
  },
  'oil-dispenser-aceitera': {
    w: 7, h: 26, draw: () => path('M3 0 L5.5 -0.5 L5 3 H3.4 Z', C.steelD) + rect(2.7, 3, 2, 2, 0.4, C.steelD) +
      path('M2.8 5 H4.4 V9 Q7 11 7 15 V25 Q7 26 6 26 H1 Q0 26 0 25 V15 Q0 11 2.8 9 Z', C.glass) +
      path('M0.3 16 H6.7 V25 Q6.7 25.7 6 25.7 H1 Q0.3 25.7 0.3 25 Z', C.olive, 0) + shine(1.3, 13, 9),
  },
  'salt-cellar': {
    w: 11, h: 8, draw: () => path('M0 3 H11 Q11 8 5.5 8 Q0 8 0 3 Z', C.wood) + path('M0 3 Q2 -1 10.5 1.2', C.woodD, 0.45) + circ(10.5, 1.4, 0.6, C.steelD, 0.3),
  },
  'large-wooden-cutting-board': {
    w: 45, h: 30, draw: () => rect(0, 0, 45, 30, 4, C.wood) + ell(22.5, 3.5, 4, 1.4, C.woodD) +
      line(5, 10, 40, 10.5, 0.3, C.woodD) + line(5, 17, 38, 16.5, 0.3, C.woodD) + line(8, 23, 40, 23.5, 0.3, C.woodD),
  },
  'plastic-board-for-raw-meat': { w: 35, h: 25, draw: () => rect(0, 0, 35, 25, 3, '#eef3f6') + ell(17.5, 3, 3, 1.1, C.steelD) + rect(2, 22, 31, 1.2, 0.6, C.red) },
  'end-grain-cutting-board': {
    w: 40, h: 27, draw: () => {
      let s = rect(0, 0, 40, 27, 2.5, C.wood);
      for (let x = 0; x < 8; x++) for (let y = 0; y < 5; y++) if ((x + y) % 2) s += `<rect x="${1 + x * 4.75}" y="${1.2 + y * 4.95}" width="4.75" height="4.95" fill="${C.woodD}" opacity=".55"/>`;
      return s;
    },
  },

  'wooden-spoons': {
    w: 6, h: 32, draw: () => rect(2.2, 9, 1.6, 23, 0.8, C.wood) + ell(3, 5, 2.8, 4.8, C.wood) + ell(3, 4.6, 1.6, 3, C.woodD, 0.2),
  },
  'silicone-spatula': {
    w: 6, h: 29, draw: () => rect(2.2, 9, 1.6, 20, 0.8, C.cream) + path('M0.2 1 Q3 -0.6 5.8 1 V7.6 Q3 10 0.2 7.6 Z', C.terra),
  },

  'spice-jars-and-rack': {
    w: 27, h: 11, draw: () => [C.red, C.yellow, C.sage, C.woodD].map((col, i) => {
      const x = i * 6.8;
      return rect(x, 2.6, 5.8, 8.4, 1.3, C.glass) + `<rect x="${x + 0.4}" y="6.5" width="5" height="4.1" rx="1" fill="${col}"/>` +
        rect(x - 0.1, 0.4, 6, 2.6, 0.9, C.wood);
    }).join(''),
  },
  'glass-food-containers': {
    w: 20, h: 15, draw: () => rect(0, 9, 20, 6, 1.4, C.glass) + rect(-0.3, 7.5, 20.6, 1.9, 0.9, C.sage) +
      rect(2, 2, 16, 5.6, 1.3, C.glass) + rect(1.7, 0.6, 16.6, 1.8, 0.9, C.blue),
  },
  'proofing-basket': {
    w: 23, h: 9, draw: () => path('M0 1 H23 Q22 9 11.5 9 Q1 9 0 1 Z', '#e2c08f') +
      [3, 5.5].map(y => path(`M1.5 ${y} Q11.5 ${y + 2} 21.5 ${y}`, 'none', 0.3)).join(''),
  },
  'kitchen-timer': {
    w: 8, h: 8, draw: () => path('M0.5 7.5 Q0 1 4 1 Q8 1 7.5 7.5 Z', C.white) + path('M0.6 4.5 Q4 3.4 7.4 4.5', 'none', 0.35) +
      rect(3.2, 0, 1.6, 1.4, 0.5, C.red) + circ(4, 6, 0.4, C.red, 0.2),
  },

  // Hanging from the rail, folded over it.
  'tea-towels': {
    w: 18, h: 25, draw: () => {
      let s = rect(0, 0, 18, 25, 1.5, C.white);
      for (const x of [2.5, 7.75, 13]) s += `<rect x="${x}" y="0.3" width="2.5" height="24.4" fill="${C.red}" opacity=".55"/>`;
      for (const y of [6, 13, 20]) s += `<rect x="0.3" y="${y}" width="17.4" height="2" fill="${C.red}" opacity=".35"/>`;
      return s + rect(0, 0, 18, 3.5, 1.5, '#f2ddd2');
    },
  },
  'oven-mitts': {
    w: 14, h: 26, draw: () => path('M7 0 V3', 'none', 0.5) +
      path('M2 3 H12 V16 Q14 16 14 19 Q14 22 10.5 22 H4 Q0 22 0 18 V7 Q0 3 2 3 Z', C.sage) + rect(0, 21.5, 14, 4.5, 1.2, C.cream) +
      line(3, 9, 11, 9, 0.3) + line(3, 13.5, 11, 13.5, 0.3),
  },
  'apron': {
    w: 24, h: 28, draw: () => path('M7 6 Q12 -2 17 6', 'none', 0.6) +
      path('M7 6 H17 V11 Q17 12.5 21 12.5 L24 26 Q24 28 22 28 H2 Q0 28 0 26 L3 12.5 Q7 12.5 7 11 Z', C.blue) +
      rect(8, 17, 8, 6, 1.4, C.cream),
  },
};

// ---------------------------------------------------------------- top view (inside drawers)

export const TOP = {
  'turner': {
    w: 8.5, l: 33, draw: () => rect(0, 0, 8.5, 12, 1.6, C.black) + [2.2, 4.2, 6.2].map(x => rect(x, 2, 0.9, 7.5, 0.45, C.blackL, 0.2)).join('') +
      rect(3.4, 11.5, 1.7, 21.5, 0.85, C.black),
  },
  'fish-spatula': {
    w: 8, l: 31, draw: () => path('M0.5 0 H8 L7 13 H2.5 Z', C.steel) + [2.5, 4, 5.5].map(x => line(x, 2, x - 0.4, 10.5, 0.5, C.steelD)).join('') +
      rect(3.6, 12.5, 1.3, 4, 0.5, C.steelD) + rect(3, 16, 2.5, 15, 1.2, C.wood),
  },
  'ladle': {
    w: 9, l: 32, draw: () => circ(4.5, 4.5, 4.3, C.steel) + circ(4.5, 4.5, 3, C.steelD, 0.3) + rect(3.8, 8.6, 1.4, 21, 0.7, C.steel) +
      circ(4.5, 30.5, 1.2, 'none', 0.5),
  },
  'tongs': {
    w: 4.5, l: 30, draw: () => path('M0.5 0 Q0 15 1.6 30 H2.9 Q4.5 15 4 0 Z', C.steel) + line(2.25, 2, 2.25, 26, 0.3, C.steelD) +
      rect(0.9, 24, 2.7, 6, 1, C.black),
  },
  'spider-strainer': {
    w: 12, l: 37, draw: () => circ(6, 6, 5.8, C.cream) + [3, 6, 9].map(x => line(x, 1, x, 11, 0.25)).join('') +
      [3, 6, 9].map(y => line(1, y, 11, y, 0.25)).join('') + rect(5.1, 11.5, 1.8, 25.5, 0.9, C.wood),
  },
  'pastry-brush': {
    w: 4, l: 22, draw: () => rect(0.2, 0, 3.6, 6, 0.8, C.yellow) + rect(0, 5.5, 4, 1.5, 0.5, C.steelD) + rect(1, 7, 2, 15, 1, C.wood),
  },
  'kitchen-tweezers': {
    w: 2.5, l: 30, draw: () => path('M0.3 0 L1.1 29 H1.4 L2.2 0', 'none', 0.7) + path('M0.3 0 L1.1 29 H1.4 L2.2 0', 'none', 0.35, `stroke="${C.steel}"`),
  },
  'rolling-pin': {
    w: 5, l: 45, draw: () => rect(1.3, 0, 2.4, 7, 1.2, C.woodD) + rect(0, 7, 5, 31, 2.2, C.wood) + rect(1.3, 38, 2.4, 7, 1.2, C.woodD),
  },
  'fine-mesh-strainer': {
    w: 14, l: 34, draw: () => circ(7, 7, 6.8, C.steel) + circ(7, 7, 5.3, C.steelD, 0.3) + rect(6.2, 13.6, 1.6, 20, 0.8, C.black),
  },
  'wooden-spoons': { w: 6, l: 32, draw: () => ell(3, 5, 2.8, 4.8, C.wood) + rect(2.2, 9, 1.6, 23, 0.8, C.wood) },
  'silicone-spatula': { w: 6, l: 29, draw: () => path('M0.2 1 Q3 -0.6 5.8 1 V7.6 Q3 10 0.2 7.6 Z', C.terra) + rect(2.2, 9, 1.6, 20, 0.8, C.cream) },
  'whisk': {
    w: 7, l: 30, draw: () => path('M3.5 15 Q-1 6 3.5 0 Q8 6 3.5 15', C.steel, 0.4) + path('M3.5 15 Q1.4 7 3.5 0 Q5.6 7 3.5 15', 'none', 0.3) +
      rect(2.4, 15, 2.2, 15, 1.1, C.black),
  },
};

// Approximate real sizes (cm) for things without a drawing yet: [width, height].
export const SIZE = {
  'high-speed-blender': [20, 45], 'food-processor': [24, 40], 'rice-cooker': [26, 24], 'thermomix': [33, 34],
  'hand-blender-turmix': [7, 38], 'sous-vide': [7, 37], 'pasta-machine': [20, 18], 'vacuum-sealer': [38, 9],
  'gas-pizza-flatbread-oven': [63, 30],
};
