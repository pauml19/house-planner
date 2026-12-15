// The cozy 2D kitchen: one long wall that scrolls sideways.
// Have = full colour, Want = grey silhouette, Undecided/Skip = not shown.
// Drawer, cabinets and fridge are closed: tap them to see what's inside.

import { esc } from './util.js';

export const CLOSED_SPOTS = {
  drawer: { label: 'Drawer', icon: '🗃️' },
  cabinet: { label: 'Under the counter', icon: '🚪' },
  fridge: { label: 'Fridge', icon: '🧊' },
};

const OPEN_SPOTS = ['knife-strip', 'crock', 'stovetop', 'wall-shelf', 'counter'];

function token(n, cls = '') {
  return `<a class="tok st-${esc(n.status)} ${cls}" href="#/list/${encodeURIComponent(n.id)}" data-from-kitchen title="${esc(n.name)}${n.status === 'want' ? ' (wanted)' : ''}"><span>${esc(n.icon || '📦')}</span></a>`;
}

function zone(spot, items, cls) {
  return `<div class="zone z-${spot} ${cls || ''}">${items.map(n => token(n)).join('')}</div>`;
}

function closedDoor(spot, items, cls, inner = '', showCount = true) {
  const have = items.filter(n => n.status === 'have').length;
  const want = items.length - have;
  const count = items.length && showCount
    ? `<span class="door-count">${have ? `${have} ✓` : ''}${have && want ? ' · ' : ''}${want ? `${want} ☆` : ''}</span>`
    : '';
  return `<button class="door ${cls}" data-action="open-spot" data-spot="${spot}" aria-label="Open ${esc(CLOSED_SPOTS[spot].label)}">${inner}${count}</button>`;
}

export function kitchenHTML(needs, openSpot) {
  const shown = needs.filter(n => n.status === 'have' || n.status === 'want')
    .sort((a, b) => (a.status === b.status ? 0 : a.status === 'have' ? -1 : 1));
  const at = spot => shown.filter(n => (n.spot || 'drawer') === spot);
  const known = new Set([...OPEN_SPOTS, ...Object.keys(CLOSED_SPOTS)]);
  const drawerItems = [...at('drawer'), ...shown.filter(n => !known.has(n.spot || 'drawer'))];

  const have = shown.filter(n => n.status === 'have').length;
  const want = shown.length - have;

  const panel = openSpot && CLOSED_SPOTS[openSpot] ? (() => {
    const items = openSpot === 'drawer' ? drawerItems : at(openSpot);
    return `<div class="spot-panel" role="dialog" aria-label="${esc(CLOSED_SPOTS[openSpot].label)}">
      <div class="spot-head"><strong>${CLOSED_SPOTS[openSpot].icon} ${esc(CLOSED_SPOTS[openSpot].label)}</strong>
        <button class="icon-btn" data-action="close-spot" aria-label="Close">✕</button></div>
      ${items.length
        ? `<div class="spot-items">${items.map(n => `<a class="spot-item st-${esc(n.status)}" href="#/list/${encodeURIComponent(n.id)}" data-from-kitchen>
            <span class="tok st-${esc(n.status)}"><span>${esc(n.icon || '📦')}</span></span><span>${esc(n.name)}</span></a>`).join('')}</div>`
        : '<p class="muted">Empty for now.</p>'}
    </div>`;
  })() : '';

  return `<div class="kitchen-page">
    <div class="kitchen-legend">
      <span><span class="tok st-have mini"><span>🍳</span></span> ${have} you have</span>
      <span><span class="tok st-want mini"><span>🍳</span></span> ${want} on the wishlist</span>
      <span class="muted small">Tap anything to open it. Drawers, cabinets and the fridge open too.</span>
    </div>
    <div class="scene-scroll" data-scroll="kitchen">
      <div class="scene">
        <div class="wall"></div>
        <div class="backsplash"></div>
        <div class="floor"></div>

        <!-- fridge -->
        <div class="fridge"><i class="fh1"></i><i class="fh2"></i><i class="fsplit"></i>
          ${closedDoor('fridge', at('fridge'), 'door-fridge')}
        </div>

        <!-- run A: window, crock, knife strip, drawer + cabinets -->
        <div class="window"><i></i><span class="plant">🪴</span></div>
        <div class="clock">🕰️</div>
        <div class="strip-bar"></div>
        ${zone('knife-strip', at('knife-strip'))}
        <div class="crock-pot"></div>
        ${zone('crock', at('crock'))}
        <div class="counter-top ct-a"></div>
        ${closedDoor('drawer', drawerItems, 'door-drawer', '<i class="handle"></i>')}
        ${closedDoor('cabinet', at('cabinet'), 'door-cab-a', '<i class="handle h-left"></i><i class="handle h-right"></i>')}

        <!-- stove -->
        <div class="hood"></div>
        <div class="cooktop"><i></i><i></i><i></i><i></i></div>
        ${zone('stovetop', at('stovetop'))}
        <div class="oven"><i class="oven-window"></i><i class="oven-handle"></i></div>

        <!-- run C: shelf, counter, cabinets -->
        <div class="shelf-plank"></div>
        ${zone('wall-shelf', at('wall-shelf'))}
        ${zone('counter', at('counter'))}
        <div class="counter-top ct-c"></div>
        ${closedDoor('cabinet', at('cabinet'), 'door-cab-c', '<i class="handle h-left"></i><i class="handle h-right"></i>', false)}
        <div class="rug"></div>
      </div>
    </div>
    ${panel}
  </div>`;
}
