import * as store from './store.js';
import { ROOM, STATUSES, PRIORITIES, LEVELS, label, cheapestPick, budget } from './model.js';
import { PLACES, placeOf } from './places.js';
import { seedNeeds, SEED_V2 } from './seed.js';
import {
  esc, newId, parsePrice, money, today, shortDate, hostname, extractUrl, fetchLinkInfo, makeBookmarklet,
} from './util.js';
import { kitchenHTML, cameraTo, CONTAINERS, previewHTML, VIEW } from './kitchen.js';

const $ = (s, root = document) => root.querySelector(s);
const wide = window.matchMedia('(min-width: 900px)');
const VIEWS = ['list', 'kitchen', 'setup', 'sort', 'budget', 'settings'];

const state = {
  user: null,
  ready: false,
  denied: false,
  categories: [],
  needs: [],
  meta: {},
  route: { view: 'list', id: null },
  filters: { q: '', status: 'all', priority: 'all', category: 'all' },
  later: new Set(),      // "Later" in Sort mode, this visit only
  pendingAdd: null,      // product coming from the bookmarklet or Android share
  focusName: null,       // newly created item: focus its name field
  checkedSetup: false,
  listY: 0,
  openDrawer: null,      // kitchen: which drawer is open (seen from above)
  cam: null,             // kitchen: camera transform while zoomed into a drawer
  animating: false,
  backTo: null,          // where an item's "back" link goes (the list or the kitchen)
};
let unsubscribe = null;
let lastView = '';
let lastId = null;

boot();

// ---------------------------------------------------------------- startup

async function boot() {
  captureShareTarget();
  readRoute();
  try {
    await store.init();
  } catch (err) {
    document.body.innerHTML = `<p class="fatal">Couldn't load Firebase (${esc(err.message)}). Check your connection and reload.</p>`;
    return;
  }
  if (!store.isConfigured) document.body.classList.add('demo');
  store.onWriteError(err => toast(errorText(err), true));
  bindEvents();
  store.watchAuth(onUser);
  if ('serviceWorker' in navigator && location.protocol === 'https:') {
    navigator.serviceWorker.register('./sw.js').catch(() => {});
  }
}

// Android "Share → House Planner" opens ./?title=…&text=…&url=…
function captureShareTarget() {
  const p = new URLSearchParams(location.search);
  if (!p.has('url') && !p.has('text') && !p.has('title')) return;
  const url = extractUrl(p.get('url')) || extractUrl(p.get('text'));
  state.pendingAdd = { url, title: url ? '' : p.get('title') || '', image: '', price: '', fetch: true };
  history.replaceState(null, '', location.pathname + '#/list');
}

function readRoute() {
  const raw = location.hash.replace(/^#\/?/, '');
  const [path, query = ''] = raw.split('?');
  const [view, id] = path.split('/');
  if (view === 'add') {   // from the bookmarklet
    const p = new URLSearchParams(query);
    state.pendingAdd = { url: p.get('url') || '', title: p.get('title') || '', image: p.get('image') || '', price: p.get('price') || '' };
    history.replaceState(null, '', location.pathname + location.search + '#/list');
    state.route = { view: 'list', id: null };
    return;
  }
  state.route = { view: VIEWS.includes(view) ? view : 'list', id: id ? decodeURIComponent(id) : null };
}

function onRoute() {
  const prev = state.route;
  const wasList = prev.view === 'list' && !prev.id;
  if (wasList && !wide.matches) state.listY = window.scrollY;
  readRoute();
  const { view, id } = state.route;
  if (view === 'list' && id && prev.view === 'kitchen') state.backTo = '#/kitchen';
  else if (view !== 'list' || !id) state.backTo = null;
  render();
  maybeOpenPending();
}

async function onUser(user) {
  if (unsubscribe) { unsubscribe(); unsubscribe = null; }
  state.user = user;
  state.ready = false;
  state.denied = false;
  if (!user) { showLogin(); return; }
  showApp();
  render();
  try {
    await store.ensureSeeded();
  } catch (err) {
    if (isDenied(err)) { state.denied = true; render(); return; }
    toast(errorText(err), true);
  }
  unsubscribe = store.subscribe(onData, err => {
    if (isDenied(err)) state.denied = true; else toast(errorText(err), true);
    render();
  });
}

function onData(d) {
  state.categories = d.categories;
  state.needs = d.needs;
  state.meta = d.meta || {};
  state.ready = true;
  addNewStarterItems();
  if (!state.checkedSetup) {
    state.checkedSetup = true;
    if (!state.meta.setupDone && state.route.view === 'list' && !state.route.id && !state.pendingAdd) {
      location.hash = '#/setup';   // hashchange renders
      return;
    }
  }
  render();
  maybeOpenPending();
}

// Kitchen zoom buttons: keep the same spot in the middle of the view.
const ZOOMS = [1, 1.6, 2.5];
function zoomKitchen(step) {
  const i = Math.max(0, Math.min(ZOOMS.length - 1, ZOOMS.indexOf(state.kZoom || 1) + step));
  const w = $('.scene-wrap');
  if (!w || ZOOMS[i] === (state.kZoom || 1)) return;
  const cx = (w.scrollLeft + w.clientWidth / 2) / w.scrollWidth;
  const cy = (w.scrollTop + w.clientHeight / 2) / w.scrollHeight;
  state.kZoom = ZOOMS[i];
  render();
  const w2 = $('.scene-wrap');
  w2.scrollLeft = cx * w2.scrollWidth - w2.clientWidth / 2;
  w2.scrollTop = cy * w2.scrollHeight - w2.clientHeight / 2;
}

// Kitchen camera: zoom into a drawer, cabinet or the fridge, then show what's inside.
function openDrawer(el) {
  if (state.animating) return;
  const id = el.dataset.drawer;
  if (!CONTAINERS[id]) return;
  const wrap = $('.scene-wrap');
  const cam = wrap && $('.cam', wrap);
  if (!cam) return;
  wrap.classList.add('locked');     // no scrollbars popping up mid-zoom (they would shift the room)
  const t = cameraTo(wrap, el);
  state.animating = true;
  el.classList.add('pulling');
  cam.style.transition = 'transform .6s cubic-bezier(.35,.7,.2,1)';
  cam.getBoundingClientRect();      // commit the start state so the change animates
  cam.style.transform = t;
  setTimeout(() => {
    state.animating = false;
    state.cam = t;
    state.openDrawer = id;
    render();
    pinDrawerView();
  }, 620);
}

// The inside view is a fixed panel now, so it needs no pinning to the scroll position.
function pinDrawerView() {}

function closeDrawer() {
  if (state.animating || !state.openDrawer) return;
  state.openDrawer = null;
  render();                         // scene comes back still zoomed in
  const cam = $('.cam');
  if (!cam) { state.cam = null; return; }
  state.animating = true;
  cam.getBoundingClientRect();
  cam.style.transition = 'transform .55s cubic-bezier(.35,.7,.2,1)';
  cam.style.transform = 'none';
  state.cam = null;                 // a re-render meanwhile draws the kitchen unzoomed
  setTimeout(() => {
    state.animating = false;
    cam.style.transition = '';
    $('.scene-wrap')?.classList.remove('locked');
  }, 580);
}

// Items added to the starter list after it was first loaded (round 6: cutlery drawer).
function addNewStarterItems() {
  if ((state.meta.seedVersion || 1) >= 2 || state.addedStarters) return;
  state.addedStarters = true;
  const existing = new Set(state.needs.map(n => n.id));
  for (const n of seedNeeds()) {
    if (!SEED_V2.includes(n.id) || existing.has(n.id)) continue;
    const { id, ...rest } = n;
    store.saveNeed(id, rest);
  }
  store.saveMeta({ seedVersion: 2 });
}

function maybeOpenPending() {
  if (!state.ready || !state.pendingAdd || $('#productDialog').open) return;
  const prefill = state.pendingAdd;
  state.pendingAdd = null;
  openProductDialog({ prefill });
}

// ---------------------------------------------------------------- login

function showLogin() {
  $('#app').hidden = true;
  $('#login').hidden = false;
}
function showApp() {
  $('#login').hidden = true;
  $('#app').hidden = false;
}

async function onLogin(e) {
  e.preventDefault();
  const f = e.target;
  const err = $('.error', f);
  err.textContent = '';
  f.querySelector('button[type=submit]').disabled = true;
  try {
    await store.login(f.email.value.trim(), f.password.value);
    f.password.value = '';
  } catch (ex) {
    err.textContent = /invalid|wrong|not-found|credential/.test(ex.code || '') ? 'Wrong email or password.' : errorText(ex);
  } finally {
    f.querySelector('button[type=submit]').disabled = false;
  }
}

async function onForgot() {
  const f = $('#loginForm');
  const email = f.email.value.trim();
  const msg = $('.error', f);
  if (!email) { msg.textContent = 'Type your email above first.'; return; }
  try {
    await store.resetPassword(email);
    msg.textContent = 'If that account exists, a reset email is on its way.';
  } catch (ex) {
    msg.textContent = errorText(ex);
  }
}

// ---------------------------------------------------------------- rendering

const byOrder = (a, b) => (a.order ?? 0) - (b.order ?? 0) || String(a.name).localeCompare(String(b.name));
const roomCats = () => state.categories.filter(c => (c.room || ROOM) === ROOM).sort(byOrder);
const needsIn = catId => state.needs.filter(n => n.categoryId === catId).sort(byOrder);
const needById = id => state.needs.find(n => n.id === id);
const catById = id => state.categories.find(c => c.id === id);
const plural = (n, word) => `${n} ${word}${n === 1 ? '' : 's'}`;

function render() {
  if (!state.user) return;
  updateNav();
  const main = $('#main');
  const { view, id } = state.route;
  const sameView = view === lastView;
  const ae = document.activeElement;
  const typing = ae && main.contains(ae) &&
    (ae.tagName === 'TEXTAREA' || ae.tagName === 'SELECT' ||
      (ae.tagName === 'INPUT' && !['button', 'checkbox', 'radio', 'submit'].includes(ae.type)));

  // Don't yank the field someone is typing in: only refresh the list beside it.
  if (typing && sameView && id === lastId) { refreshListBody(); return; }

  const scrolls = sameView
    ? [...main.querySelectorAll('[data-scroll]')].map(el => [el.dataset.scroll, el.scrollTop, el.scrollLeft])
    : [];
  const oldScene = $('[data-scroll="kitchen"]', main);
  if (view !== 'kitchen' && oldScene) state.kitchenX = oldScene.scrollLeft;
  const y = window.scrollY;
  main.innerHTML = viewHTML();
  for (const [key, top, left] of scrolls) {
    const el = main.querySelector(`[data-scroll="${CSS.escape(key)}"]`);
    if (el) { el.scrollTop = top; el.scrollLeft = left; }
  }
  const k = view === 'kitchen' && !oldScene && $('[data-scroll="kitchen"]', main);
  // The room just appeared: back to where you were, or (first time, phone) the stove and counters.
  if (k) k.scrollLeft = state.kitchenX ?? (k.scrollWidth * (110 - VIEW.x) / VIEW.w - k.clientWidth / 2);
  if (view === 'kitchen' && state.openDrawer) pinDrawerView();
  state.drawerShown = view === 'kitchen' && !!state.openDrawer;   // only animate the drawer the first time
  if (view !== 'kitchen') { state.openDrawer = null; state.cam = null; }
  if (sameView && (id === lastId || view === 'kitchen')) window.scrollTo(0, y);
  else if (view === 'list' && !id && !wide.matches) window.scrollTo(0, state.listY);
  else window.scrollTo(0, 0);
  lastView = view;
  lastId = id;

  if (state.focusName && state.focusName === id) {
    const el = $('#detail [data-field="name"]');
    if (el) { el.focus(); el.select(); state.focusName = null; }
  }
}

function refreshListBody() {
  const body = $('#listBody');
  if (body) body.innerHTML = listBodyHTML();
}

function updateNav() {
  const undecided = state.needs.filter(n => n.status === 'undecided').length;
  document.querySelectorAll('[data-nav]').forEach(a => a.classList.toggle('on', a.dataset.nav === state.route.view));
  document.querySelectorAll('[data-badge="sort"]').forEach(b => { b.textContent = undecided || ''; b.hidden = !undecided; });
}

function viewHTML() {
  if (state.denied) return deniedHTML();
  if (!state.ready) return '<p class="loading">Loading your kitchen…</p>';
  switch (state.route.view) {
    case 'kitchen': return kitchenHTML(state.needs, { openDrawer: state.openDrawer, cam: state.cam, zoom: state.kZoom || 1, calm: lastView === 'kitchen' && state.drawerShown }) +
      (state.route.id ? kitchenPopupHTML(state.route.id) : '');
    case 'setup': return setupHTML();
    case 'sort': return sortHTML();
    case 'budget': return budgetHTML();
    case 'settings': return settingsHTML();
    default: return listViewHTML();
  }
}

function deniedHTML() {
  return `<div class="page"><section class="card">
    <h1>This account isn't allowed in yet</h1>
    <p>The database only lets in the user IDs listed in <code>firestore.rules</code>.
    Add this one there and publish the rules again:</p>
    <p><code class="uid">${esc(state.user.uid)}</code></p>
    <button class="btn" data-action="logout">Sign out</button>
  </section></div>`;
}

// ---- List

function listViewHTML() {
  const id = state.route.id;
  if (!wide.matches && id) {
    return `<section class="pane solo" data-scroll="detail-${esc(id)}"><div id="detail">${detailHTML(id)}</div></section>`;
  }
  const list = `<section class="pane list-pane" data-scroll="list">${filtersHTML()}<div id="listBody">${listBodyHTML()}</div></section>`;
  const detail = wide.matches
    ? `<section class="pane detail-pane" data-scroll="detail-${esc(id || 'none')}"><div id="detail">${id ? detailHTML(id) : detailEmptyHTML()}</div></section>`
    : '';
  return `<div class="split">${list}${detail}</div>
    <button class="fab" data-action="new-need" aria-label="Add an item" title="Add an item">＋</button>`;
}

function filtersHTML() {
  const f = state.filters;
  const count = s => state.needs.filter(n => (s === 'all' ? n.status !== 'skip' : n.status === s)).length;
  const chips = [['all', 'All'], ...STATUSES.map(s => [s.id, s.label])].map(([v, l]) =>
    `<button class="chip ${f.status === v ? 'on' : ''} ${v === 'all' ? '' : 'st-' + v}" data-action="filter-status" data-v="${v}">${l} <span class="n">${count(v)}</span></button>`).join('');
  const cats = roomCats().map(c => `<option value="${esc(c.id)}" ${f.category === c.id ? 'selected' : ''}>${esc(c.name)}</option>`).join('');
  const prios = PRIORITIES.map(p => `<option value="${p.id}" ${f.priority === p.id ? 'selected' : ''}>${p.label}</option>`).join('');
  const cta = state.meta.setupDone ? '' : '<a class="cta" href="#/setup">✨ Start here: tap what you already have</a>';
  return `${cta}<div class="filters">
    <input type="search" id="q" placeholder="Search items and products…" value="${esc(f.q)}" autocomplete="off">
    <div class="chips">${chips}</div>
    <div class="selects">
      <select data-filter="category" aria-label="Category"><option value="all">All categories</option>${cats}</select>
      <select data-filter="priority" aria-label="Priority"><option value="all">Any priority</option>${prios}</select>
    </div>
  </div>`;
}

function listBodyHTML() {
  const f = state.filters;
  const q = f.q.trim().toLowerCase();
  const match = n =>
    (f.status === 'all' ? n.status !== 'skip' : n.status === f.status) &&
    (f.priority === 'all' || n.priority === f.priority) &&
    (!q || String(n.name).toLowerCase().includes(q) ||
      (n.options || []).some(o => String(o.title || '').toLowerCase().includes(q)));

  const cats = roomCats();
  const groups = cats.filter(c => f.category === 'all' || f.category === c.id).map(c => [c, needsIn(c.id)]);
  const known = new Set(cats.map(c => c.id));
  const orphans = state.needs.filter(n => !known.has(n.categoryId)).sort(byOrder);
  if (orphans.length && f.category === 'all') groups.push([{ name: 'Other' }, orphans]);

  let html = '';
  for (const [c, all] of groups) {
    const shown = all.filter(match);
    if (!shown.length) continue;
    const active = all.filter(n => n.status !== 'skip');
    const have = active.filter(n => n.status === 'have').length;
    const pct = active.length ? Math.round((have / active.length) * 100) : 0;
    html += `<div class="group">
      <div class="group-head"><h3>${esc(c.name)}</h3><span class="muted small">${have}/${active.length} have</span></div>
      <div class="bar"><i style="width:${pct}%"></i></div>
      ${shown.map(rowHTML).join('')}
    </div>`;
  }
  return html || '<p class="empty">Nothing matches these filters.</p>';
}

function rowHTML(n) {
  const options = n.options || [];
  const got = options.find(o => o.got);
  const pick = cheapestPick(n);
  const bits = [];
  if (n.status !== 'have') bits.push(`<span class="prio p-${esc(n.priority)}">${esc(label(PRIORITIES, n.priority))}</span>`);
  if (got) bits.push(esc(got.title || 'Got it'));
  else if (pick) bits.push(esc(money(pick.price)));
  if (options.length && !got) bits.push(plural(options.length, 'product'));
  return `<a class="row st-${esc(n.status)} ${state.route.id === n.id ? 'sel' : ''}" href="#/list/${encodeURIComponent(n.id)}">
    <span class="ico">${esc(n.icon || '📦')}</span>
    <span class="txt"><span class="name">${esc(n.name)}</span><span class="sub">${bits.join(' · ')}</span></span>
    <span class="pill st-${esc(n.status)}">${esc(label(STATUSES, n.status))}</span>
  </a>`;
}

function detailEmptyHTML() {
  const have = state.needs.filter(n => n.status === 'have').length;
  const want = state.needs.filter(n => n.status === 'want').length;
  return `<div class="detail-empty">
    <div class="big-ico">🍳</div>
    <p><strong>${have}</strong> things you have · <strong>${want}</strong> you want</p>
    <p class="muted">Pick an item on the left to see and add products, or add a new item with ＋.</p>
  </div>`;
}

// Kitchen: an item opens in a pop-up over the scene, with the same editor as the list.
function kitchenPopupHTML(id) {
  const n = needById(id);
  const calm = lastView === 'kitchen' && lastId === id ? 'calm' : '';   // already open: don't animate again
  return `<div class="kpop-backdrop ${calm}" data-action="close-pop"></div>
    <section class="kpop ${calm}" role="dialog" aria-modal="true" aria-label="${esc(n ? n.name : 'Item')}" data-scroll="pop-${esc(id)}">
      <a class="kpop-close" href="#/kitchen" aria-label="Close" title="Close (Esc)">✕</a>
      ${n ? `<div class="kpop-art st-${esc(n.status)}">${previewHTML(n)}</div>` : ''}
      <div id="detail">${detailHTML(id, true)}</div>
    </section>`;
}

function detailHTML(id, popup = false) {
  const n = needById(id);
  if (!n) {
    const back = popup ? '<a class="btn" href="#/kitchen">Back to the kitchen</a>' : '<a class="btn" href="#/list">Back to the list</a>';
    return state.focusName === id
      ? '<p class="loading">Creating…</p>'
      : `<div class="detail-empty"><p>This item doesn't exist any more.</p><p>${back}</p></div>`;
  }
  const seg = (field, list, cur) => `<div class="seg">${list.map(x =>
    `<button class="${cur === x.id ? 'on' : ''} ${field === 'status' ? 'st-' + x.id : 'p-' + x.id}" data-action="set-field" data-field="${field}" data-v="${x.id}">${x.icon ? x.icon + ' ' : ''}${x.label}</button>`).join('')}</div>`;
  const catOptions = roomCats().map(c => `<option value="${esc(c.id)}" ${n.categoryId === c.id ? 'selected' : ''}>${esc(c.name)}</option>`).join('');
  const place = placeOf(n);
  const spotOptions = PLACES.map(s => `<option value="${s.id}" ${place === s.id ? 'selected' : ''}>${s.label}</option>`).join('');
  const options = n.options || [];
  return `<div class="detail">
    <div class="detail-top">
      ${popup
        ? `<a class="link" href="#/list/${encodeURIComponent(n.id)}">Open in the list</a>
           <button class="link danger" data-action="delete-need">Delete item</button>`
        : `<a class="back ${state.backTo ? 'show' : ''}" href="${state.backTo || '#/list'}">← ${state.backTo ? 'Kitchen' : 'List'}</a>
           <button class="link danger" data-action="delete-need">Delete item</button>`}
    </div>
    <div class="title-row">
      <input class="icon-input" data-field="icon" value="${esc(n.icon || '📦')}" aria-label="Icon (an emoji)" title="Icon: type or paste an emoji">
      <input class="name-input" data-field="name" value="${esc(n.name)}" aria-label="Item name">
    </div>
    <div class="field"><span class="lbl">Status</span>${seg('status', STATUSES, n.status)}</div>
    <div class="field"><span class="lbl">Priority</span>${seg('priority', PRIORITIES, n.priority)}</div>
    <div class="grid2">
      <label class="field"><span class="lbl">Category</span><select data-field="categoryId">${catOptions}</select></label>
      <label class="field"><span class="lbl">Spot in the kitchen</span><select data-field="spot">${spotOptions}</select></label>
    </div>
    <label class="field"><span class="lbl">Note</span><textarea data-field="note" rows="2" placeholder="e.g. old IKEA one, replace someday">${esc(n.note || '')}</textarea></label>
    <h3 class="section-title">Products</h3>
    ${options.length ? options.map(o => optionHTML(n, o)).join('') : '<p class="muted">No product yet. Add the one you\'d buy (Pick), and a Premium upgrade if you dream of one.</p>'}
    <button class="btn" data-action="add-option">＋ Add product</button>
  </div>`;
}

function optionHTML(n, o) {
  const host = hostname(o.url);
  const title = esc(o.title || host || 'Product');
  const meta = [];
  meta.push(o.price != null ? `${esc(money(o.price))}${o.priceDate ? ` <span class="muted">· ${esc(shortDate(o.priceDate))}</span>` : ''}` : '<span class="muted">No price</span>');
  if (host) meta.push(`<span class="muted">${esc(host)}</span>`);
  return `<div class="opt ${o.got ? 'got' : ''}">
    <div class="thumb">${o.image ? `<img src="${esc(o.image)}" alt="" loading="lazy" referrerpolicy="no-referrer">` : `<span>${esc(n.icon || '📦')}</span>`}</div>
    <div class="opt-body">
      <div class="tags">
        <span class="lvl lvl-${esc(o.level)}">${esc(label(LEVELS, o.level))}</span>
        ${o.got ? `<span class="lvl lvl-got">✓ Got it${o.paid != null ? ' · ' + esc(money(o.paid)) : ''}</span>` : ''}
      </div>
      <div class="opt-title">${o.url ? `<a href="${esc(o.url)}" target="_blank" rel="noopener noreferrer">${title}</a>` : title}</div>
      <div class="opt-meta">${meta.join(' · ')}</div>
      ${o.notes ? `<div class="opt-notes">${esc(o.notes)}</div>` : ''}
      <div class="opt-actions">
        <button class="link" data-action="edit-option" data-opt="${esc(o.id)}">Edit</button>
        ${o.got
          ? `<button class="link" data-action="ungot-option" data-opt="${esc(o.id)}">Undo "got it"</button>`
          : `<button class="link" data-action="got-option" data-opt="${esc(o.id)}">Got it</button>`}
        <button class="link danger" data-action="delete-option" data-opt="${esc(o.id)}">Remove</button>
      </div>
    </div>
  </div>`;
}

// ---- Setup: what do you already have?

function setupHTML() {
  const have = state.needs.filter(n => n.status === 'have').length;
  const sections = roomCats().map(c => {
    const items = needsIn(c.id).filter(n => n.status !== 'skip');
    if (!items.length) return '';
    return `<h2>${esc(c.name)}</h2><div class="tiles">${items.map(n =>
      `<button class="tile ${n.status === 'have' ? 'on' : ''}" data-action="toggle-have" data-id="${esc(n.id)}" aria-pressed="${n.status === 'have'}">
        <span class="ico">${esc(n.icon || '📦')}</span><span>${esc(n.name)}</span>
      </button>`).join('')}</div>`;
  }).join('');
  return `<div class="page setup">
    <h1>What do you already have?</h1>
    <p class="muted">Tap everything that's already in your kitchen. Tap again to undo. You can come back here from Settings.</p>
    ${sections}
    <div class="setup-bar"><span>${plural(have, 'item')} marked as Have</span><button class="btn primary" data-action="finish-setup">Done</button></div>
  </div>`;
}

// ---- Sort the rest

function sortQueue() {
  const rank = new Map(roomCats().map((c, i) => [c.id, i]));
  return state.needs.filter(n => n.status === 'undecided')
    .sort((a, b) => (rank.get(a.categoryId) ?? 99) - (rank.get(b.categoryId) ?? 99) || byOrder(a, b));
}

function sortHTML() {
  const all = sortQueue();
  const queue = all.filter(n => !state.later.has(n.id));
  if (!all.length) {
    return `<div class="page center">
      <div class="big-ico">🎉</div><h1>All sorted</h1>
      <p class="muted">Every item is marked Have, Want or Skip.</p>
      <p><a class="btn primary" href="#/list">See the list</a> <a class="btn" href="#/budget">See the budget</a></p>
    </div>`;
  }
  if (!queue.length) {
    return `<div class="page center">
      <div class="big-ico">⏭</div><h1>Only "later" ones left</h1>
      <p class="muted">You set ${plural(all.length, 'item')} aside.</p>
      <p><button class="btn primary" data-action="sort-again">Go through them again</button></p>
    </div>`;
  }
  const n = queue[0];
  const c = catById(n.categoryId);
  return `<div class="page sort">
    <p class="muted center">${queue.length} left to sort${state.later.size ? ` · ${state.later.size} for later` : ''}</p>
    <div class="card sort-card">
      <div class="big-ico">${esc(n.icon || '📦')}</div>
      <h1>${esc(n.name)}</h1>
      <p class="muted">${esc(c ? c.name : '')}</p>
      <p class="small muted">Priority, if you want it</p>
      <div class="seg center">${PRIORITIES.map(p =>
        `<button class="${n.priority === p.id ? 'on' : ''} p-${p.id}" data-action="sort-priority" data-id="${esc(n.id)}" data-v="${p.id}">${p.label}</button>`).join('')}</div>
    </div>
    <div class="sort-actions">
      <button class="btn big" data-action="sort" data-id="${esc(n.id)}" data-v="skip">🚫 Skip</button>
      <button class="btn big" data-action="sort" data-id="${esc(n.id)}" data-v="later">⏭ Later</button>
      <button class="btn big primary" data-action="sort" data-id="${esc(n.id)}" data-v="want">⭐ Want</button>
    </div>
    <p class="center"><button class="link" data-action="sort" data-id="${esc(n.id)}" data-v="have">✅ I already have it</button></p>
  </div>`;
}

// ---- Budget

function budgetHTML() {
  const b = budget(state.needs);
  const rows = PRIORITIES.map(p => {
    const x = b.priorities[p.id];
    const items = x.items.map(({ need, option }) =>
      `<li><a href="#/list/${encodeURIComponent(need.id)}">${esc(need.icon || '📦')} ${esc(need.name)}</a>
        <span>${option ? esc(money(option.price)) : '<em class="muted">no price</em>'}</span></li>`).join('');
    return `<details class="bud-row">
      <summary>
        <span class="prio p-${p.id}">${p.label}</span>
        <span class="muted small">${plural(x.items.length, 'item')}${x.unpriced ? ` · ${x.unpriced} without a price` : ''}</span>
        <strong>${esc(money(x.total))}</strong>
      </summary>
      <ul>${items || '<li class="muted">Nothing here yet.</li>'}</ul>
    </details>`;
  }).join('');
  return `<div class="page">
    <h1>Budget</h1>
    <div class="stat hero"><span>Still to buy</span><strong>${esc(money(b.toBuy))}</strong><small>Wanted items, at their Pick price</small></div>
    <div class="card">${rows}</div>
    <div class="stats2">
      <div class="stat"><span>Someday upgrades</span><strong>${esc(money(b.premium.total))}</strong><small>${plural(b.premium.count, 'Premium product')}</small></div>
      <div class="stat"><span>Spent so far</span><strong>${esc(money(b.spent.total))}</strong><small>${plural(b.spent.count, 'purchase')}</small></div>
    </div>
    <p class="muted small">Each wanted item counts its cheapest Pick product. Items with no priced Pick are listed but add nothing.</p>
  </div>`;
}

// ---- Settings

function settingsHTML() {
  const cats = roomCats();
  const appUrl = location.origin + location.pathname;
  const catRows = cats.map((c, i) => {
    const used = state.needs.some(n => n.categoryId === c.id);
    return `<li>
      <input data-cat-name="${esc(c.id)}" value="${esc(c.name)}" aria-label="Category name">
      <button class="icon-btn" data-action="cat-move" data-id="${esc(c.id)}" data-dir="-1" ${i === 0 ? 'disabled' : ''} aria-label="Move up">↑</button>
      <button class="icon-btn" data-action="cat-move" data-id="${esc(c.id)}" data-dir="1" ${i === cats.length - 1 ? 'disabled' : ''} aria-label="Move down">↓</button>
      <button class="icon-btn danger" data-action="cat-delete" data-id="${esc(c.id)}" ${used ? 'disabled title="Move or delete its items first"' : ''} aria-label="Delete">✕</button>
    </li>`;
  }).join('');
  return `<div class="page">
    <h1>Settings</h1>
    <section class="card">
      <h2>Account</h2>
      <p>Signed in as <strong>${esc(state.user.email)}</strong></p>
      <button class="btn" data-action="logout">${state.user.demo ? 'Restart demo' : 'Sign out'}</button>
    </section>
    <section class="card">
      <h2>Categories</h2>
      <p class="muted small">Rename by typing. A category can be deleted once it's empty.</p>
      <ul class="cat-list">${catRows}</ul>
      <form class="inline" id="addCatForm">
        <input name="name" placeholder="New category, e.g. Coffee" required>
        <button class="btn">Add</button>
      </form>
    </section>
    <section class="card">
      <h2>Adding products from shops</h2>
      <p><strong>PC:</strong> drag this button to your bookmarks bar. On a product page, click it: the app opens with the title, photo and usually the price filled in.</p>
      <p><a class="bookmarklet" href="${esc(makeBookmarklet(appUrl))}" data-action="bookmarklet">＋ House Planner</a></p>
      <p class="muted small">A few shops block bookmarklets. Pasting the link into the app still works there.</p>
      <p><strong>Android:</strong> install the app (Chrome menu ⋮ → Install app). Then on any shop page: Share → House Planner.</p>
      <p><strong>iPhone:</strong> Safari → Share → Add to Home Screen. To add a product, copy its link and paste it in the app.</p>
    </section>
    <section class="card">
      <h2>Data</h2>
      <p><button class="btn" data-action="export">Export to JSON</button> <a class="btn" href="#/setup">What do I already have?</a></p>
      <p class="muted small">The homelab server also saves a copy on the 1st of every month.</p>
    </section>
  </div>`;
}

// ---------------------------------------------------------------- product dialog

function openProductDialog({ needId = null, optionId = null, prefill = null } = {}) {
  const dlg = $('#productDialog');
  const n = needId ? needById(needId) : null;
  const o = n && optionId ? (n.options || []).find(x => x.id === optionId) : null;
  const hasPick = n && (n.options || []).some(x => x.level === 'pick');
  const v = {
    url: '', title: '', image: '', price: '', notes: '', level: hasPick ? 'premium' : 'pick',
    ...(o || {}),
    ...(prefill ? { url: prefill.url || '', title: prefill.title || '', image: prefill.image || '', price: parsePrice(prefill.price) ?? '' } : {}),
  };
  if (v.price == null) v.price = '';

  const cats = roomCats();
  const picker = n
    ? `<p class="for">${esc(n.icon || '📦')} <strong>${esc(n.name)}</strong></p>`
    : `<label class="field"><span class="lbl">For which item?</span>
        <select name="needId" required>
          <option value="">Choose…</option>
          ${cats.map(c => `<optgroup label="${esc(c.name)}">${needsIn(c.id).filter(x => x.status !== 'skip').map(x =>
            `<option value="${esc(x.id)}">${esc(x.icon || '')} ${esc(x.name)}</option>`).join('')}</optgroup>`).join('')}
          <option value="__new">＋ New item…</option>
        </select></label>
      <div class="new-need grid2" hidden>
        <label class="field"><span class="lbl">New item name</span><input name="newName" placeholder="e.g. Blender"></label>
        <label class="field"><span class="lbl">Category</span><select name="newCat">${cats.map(c => `<option value="${esc(c.id)}">${esc(c.name)}</option>`).join('')}</select></label>
      </div>`;

  dlg.innerHTML = `<form id="productForm" class="dlg" novalidate>
    <h2>${o ? 'Edit product' : 'Add a product'}</h2>
    ${picker}
    <label class="field"><span class="lbl">Link</span>
      <span class="inline"><input name="url" type="url" inputmode="url" placeholder="Paste a shop link" value="${esc(v.url)}">
      <button type="button" class="btn" data-action="fetch-info">${o ? 'Refresh' : 'Fetch info'}</button></span></label>
    <p class="fetch-status small muted" aria-live="polite"></p>
    <label class="field"><span class="lbl">Title</span><input name="title" value="${esc(v.title)}" placeholder="e.g. Vitamix 5200"></label>
    <label class="field"><span class="lbl">Image link</span><input name="image" type="url" value="${esc(v.image)}" placeholder="Right-click the photo → Copy image address"></label>
    <img class="preview" alt="" referrerpolicy="no-referrer" ${v.image ? `src="${esc(v.image)}"` : 'hidden'}>
    <div class="grid2">
      <label class="field"><span class="lbl">Price (€)</span><input name="price" inputmode="decimal" value="${esc(v.price)}" placeholder="89,99"></label>
      <label class="field"><span class="lbl">Type</span><select name="level">${LEVELS.map(l => `<option value="${l.id}" ${v.level === l.id ? 'selected' : ''}>${l.long}</option>`).join('')}</select></label>
    </div>
    <label class="field"><span class="lbl">Notes</span><textarea name="notes" rows="2">${esc(v.notes)}</textarea></label>
    <div class="dlg-actions">
      <button type="button" class="btn" data-action="close-dialog">Cancel</button>
      <button type="submit" class="btn primary">Save</button>
    </div>
  </form>`;
  dlg._ctx = { needId, optionId };
  dlg.showModal();
  if (prefill && prefill.url && (prefill.fetch || (!prefill.title && !prefill.image))) fetchInfo();
}

async function fetchInfo() {
  const f = $('#productForm');
  const status = $('.fetch-status', f);
  const url = f.url.value.trim();
  if (!/^https?:\/\//i.test(url)) { status.textContent = 'Paste a full link first (starting with https://).'; return; }
  status.textContent = 'Looking it up…';
  try {
    const info = await fetchLinkInfo(url);
    const filled = [];
    if (info.title && !f.title.value.trim()) { f.title.value = info.title; filled.push('title'); }
    if (info.image && !f.image.value.trim()) { f.image.value = info.image; showPreview(info.image); filled.push('photo'); }
    status.textContent = (filled.length ? `Filled the ${filled.join(' and ')} from ${hostname(url)}. ` : `Nothing new found on ${hostname(url)}. `) +
      (f.price.value.trim() ? '' : 'Type the price in (on PC, the bookmarklet can fill it).');
  } catch {
    status.textContent = "Couldn't read that page. Fill in the fields by hand.";
  }
}

function showPreview(src) {
  const img = $('#productDialog .preview');
  if (!img) return;
  img.hidden = !src;
  if (src) img.src = src;
}

function saveProduct(e) {
  e.preventDefault();
  const dlg = $('#productDialog');
  const f = e.target;
  const { optionId } = dlg._ctx;
  let { needId } = dlg._ctx;
  let isNew = false;

  const price = parsePrice(f.price.value);
  if (f.price.value.trim() && price == null) { toast("That price doesn't look like a number.", true); return; }
  if (!f.title.value.trim() && !f.url.value.trim()) { toast('Add at least a link or a title.', true); return; }

  if (!needId) {
    needId = f.needId.value;
    if (!needId) { toast('Choose which item this product is for.', true); return; }
    if (needId === '__new') {
      const name = f.newName.value.trim();
      if (!name) { toast('Give the new item a name.', true); return; }
      needId = createNeed({ name, categoryId: f.newCat.value, status: 'want' });
      isNew = true;
    }
  }
  const n = isNew ? null : needById(needId);
  const existing = n ? n.options || [] : [];
  const prev = optionId ? existing.find(x => x.id === optionId) : null;
  const opt = {
    id: prev ? prev.id : newId(),
    level: f.level.value,
    url: f.url.value.trim(),
    title: f.title.value.trim(),
    image: f.image.value.trim(),
    price,
    priceDate: price == null ? null : (prev && prev.price === price && prev.priceDate ? prev.priceDate : today()),
    notes: f.notes.value.trim(),
    got: prev ? !!prev.got : false,
    paid: prev ? prev.paid ?? null : null,
  };
  const options = prev ? existing.map(x => (x.id === opt.id ? opt : x)) : [...existing, opt];
  const patch = { options };
  if (n && n.status === 'undecided') patch.status = 'want';
  store.saveNeed(needId, patch);
  dlg.close();
  if (isNew) state.focusName = null;
  location.hash = (state.route.view === 'kitchen' ? '#/kitchen/' : '#/list/') + encodeURIComponent(needId);
  toast('Saved');
}

// ---------------------------------------------------------------- actions

function createNeed(fields) {
  const cats = roomCats();
  return store.createNeed({
    room: ROOM, categoryId: cats[0] ? cats[0].id : '', name: 'New item', icon: '📦',
    status: 'want', priority: 'nice', spot: 'drawer-gadgets', spotV: 2, note: '', options: [], order: Date.now(),
    ...fields,
  });
}

function bindEvents() {
  window.addEventListener('hashchange', onRoute);
  wide.addEventListener('change', render);
  document.addEventListener('click', onClick);
  $('#loginForm').addEventListener('submit', onLogin);
  $('#forgot').addEventListener('click', onForgot);

  const main = $('#main');
  main.addEventListener('change', onChange);
  main.addEventListener('input', e => {
    if (e.target.id === 'q') { state.filters.q = e.target.value; refreshListBody(); }
  });
  main.addEventListener('submit', e => {
    if (e.target.id !== 'addCatForm') return;
    e.preventDefault();
    const name = e.target.name.value.trim();
    if (!name) return;
    const max = Math.max(-1, ...state.categories.map(c => c.order ?? 0));
    store.createCategory({ room: ROOM, name, order: max + 1 });
    e.target.reset();
  });
  main.addEventListener('error', e => { if (e.target.tagName === 'IMG') e.target.classList.add('broken'); }, true);
  // Kitchen: when the room only scrolls sideways, a mouse wheel scrolls it sideways.
  main.addEventListener('wheel', e => {
    const k = e.target.closest('.scene-wrap');
    if (!k || k.classList.contains('zoomed') || Math.abs(e.deltaX) > Math.abs(e.deltaY)) return;
    if (k.scrollWidth <= k.clientWidth + 1 || k.scrollHeight > k.clientHeight + 1) return;
    k.scrollLeft += e.deltaY;
    e.preventDefault();
  }, { passive: false });
  document.addEventListener('keydown', e => {
    if (e.key === 'Escape' && state.route.view === 'kitchen' && !$('#productDialog').open) {
      if (state.route.id) location.hash = '#/kitchen';
      else if (state.openDrawer) closeDrawer();
    }
    if ((e.key === 'Enter' || e.key === ' ') && e.target.matches && e.target.matches('.drawer-front, .cab-front')) {
      e.preventDefault();
      e.target.dispatchEvent(new MouseEvent('click', { bubbles: true }));
    }
  });

  const dlg = $('#productDialog');
  dlg.addEventListener('submit', e => { if (e.target.id === 'productForm') saveProduct(e); });
  dlg.addEventListener('input', e => { if (e.target.name === 'image') showPreview(e.target.value.trim()); });
  dlg.addEventListener('change', e => {
    if (e.target.name === 'needId') $('.new-need', dlg).hidden = e.target.value !== '__new';
  });
  dlg.addEventListener('error', e => { if (e.target.tagName === 'IMG') e.target.hidden = true; }, true);
  dlg.addEventListener('close', () => setTimeout(maybeOpenPending, 0));
}

function onChange(e) {
  const t = e.target;
  if (t.matches('#detail [data-field]')) {
    const n = needById(state.route.id);
    if (!n) return;
    const field = t.dataset.field;
    let v = t.value;
    if (field === 'name') { v = v.trim(); if (!v) { t.value = n.name; return; } }
    if (field === 'icon') v = v.trim() || '📦';
    if (field === 'note') v = v.trim();
    store.saveNeed(n.id, field === 'spot' ? { spot: v, spotV: 2 } : { [field]: v });
    return;
  }
  if (t.matches('[data-filter]')) {
    state.filters[t.dataset.filter] = t.value;
    refreshListBody();
    return;
  }
  if (t.matches('[data-cat-name]')) {
    const c = catById(t.dataset.catName);
    const v = t.value.trim();
    if (!v) { t.value = c ? c.name : ''; return; }
    store.saveCategory(t.dataset.catName, { name: v });
  }
}

function onClick(e) {
  const el = e.target.closest('[data-action]');
  if (!el) return;
  const a = el.dataset.action;
  const n = needById(el.dataset.id || state.route.id);
  const opt = n && el.dataset.opt ? (n.options || []).find(o => o.id === el.dataset.opt) : null;

  switch (a) {
    case 'filter-status':
      state.filters.status = el.dataset.v;
      render();
      break;

    case 'new-need': {
      const cat = state.filters.category !== 'all' ? state.filters.category : undefined;
      const id = createNeed(cat ? { categoryId: cat } : {});
      state.focusName = id;
      location.hash = '#/list/' + encodeURIComponent(id);
      break;
    }

    case 'set-field':
      if (n) store.saveNeed(n.id, { [el.dataset.field]: el.dataset.v });
      break;

    case 'delete-need':
      if (n && confirm(`Delete "${n.name}" and its products?`)) {
        store.deleteNeed(n.id);
        location.hash = state.route.view === 'kitchen' ? '#/kitchen' : '#/list';
      }
      break;

    case 'add-option':
      if (n) openProductDialog({ needId: n.id });
      break;

    case 'edit-option':
      if (opt) openProductDialog({ needId: n.id, optionId: opt.id });
      break;

    case 'got-option': {
      if (!opt) break;
      const answer = prompt('What did you pay for it? (€) Leave empty to skip.', opt.price ?? '');
      if (answer === null) break;
      const paid = parsePrice(answer);
      store.saveNeed(n.id, {
        status: 'have',
        options: n.options.map(o => (o.id === opt.id ? { ...o, got: true, paid } : { ...o, got: false, paid: null })),
      });
      break;
    }

    case 'ungot-option':
      if (opt) {
        store.saveNeed(n.id, {
          status: 'want',
          options: n.options.map(o => (o.id === opt.id ? { ...o, got: false, paid: null } : o)),
        });
      }
      break;

    case 'delete-option':
      if (opt && confirm(`Remove "${opt.title || hostname(opt.url) || 'this product'}"?`)) {
        store.saveNeed(n.id, { options: n.options.filter(o => o.id !== opt.id) });
      }
      break;

    case 'fetch-info':
      fetchInfo();
      break;

    case 'close-dialog':
      $('#productDialog').close();
      break;

    case 'toggle-have':
      if (n) {
        const next = n.status === 'have' ? ((n.options || []).length ? 'want' : 'undecided') : 'have';
        store.saveNeed(n.id, { status: next });
      }
      break;

    case 'finish-setup':
      store.saveMeta({ setupDone: true });
      location.hash = state.needs.some(x => x.status === 'undecided') ? '#/sort' : '#/list';
      break;

    case 'sort':
      if (!n) break;
      if (el.dataset.v === 'later') { state.later.add(n.id); render(); } else store.saveNeed(n.id, { status: el.dataset.v });
      break;

    case 'sort-priority':
      if (n) store.saveNeed(n.id, { priority: el.dataset.v });
      break;

    case 'close-pop':
      location.hash = '#/kitchen';
      break;

    case 'open-drawer':
      openDrawer(el);
      break;

    case 'close-drawer':
      closeDrawer();
      break;

    case 'kzoom':
      zoomKitchen(Number(el.dataset.v));
      break;

    case 'sort-again':
      state.later.clear();
      render();
      break;

    case 'cat-move': {
      const cats = roomCats();
      const i = cats.findIndex(c => c.id === el.dataset.id);
      const j = i + Number(el.dataset.dir);
      if (i < 0 || j < 0 || j >= cats.length) break;
      [cats[i], cats[j]] = [cats[j], cats[i]];
      cats.forEach((c, k) => { if (c.order !== k) store.saveCategory(c.id, { order: k }); });
      break;
    }

    case 'cat-delete': {
      const c = catById(el.dataset.id);
      if (c && !state.needs.some(x => x.categoryId === c.id) && confirm(`Delete the category "${c.name}"?`)) {
        store.deleteCategory(c.id);
      }
      break;
    }

    case 'bookmarklet':
      e.preventDefault();
      toast('Drag this button to your bookmarks bar, then click it on a shop page.');
      break;

    case 'export':
      exportJSON();
      break;

    case 'logout':
      store.logout();
      break;
  }
}

function exportJSON() {
  const data = {
    app: 'house-planner',
    exportedAt: new Date().toISOString(),
    categories: state.categories,
    needs: state.needs,
    meta: state.meta,
  };
  const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = `house-planner-${today()}.json`;
  document.body.append(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 2000);
}

// ---------------------------------------------------------------- feedback

function toast(msg, bad = false) {
  const t = $('#toast');
  t.textContent = msg;
  t.className = 'toast show' + (bad ? ' bad' : '');
  clearTimeout(toast.timer);
  toast.timer = setTimeout(() => { t.className = 'toast'; }, bad ? 5000 : 2500);
}

const isDenied = err => err && err.code === 'permission-denied';

function errorText(err) {
  if (isDenied(err)) return "The database refused that: this account isn't in firestore.rules.";
  if (err && err.code === 'unavailable') return "Can't reach the database. Changes will sync when you're back online.";
  if (err && err.code === 'auth/network-request-failed') return 'No connection.';
  if (err && err.code === 'auth/too-many-requests') return 'Too many attempts. Wait a bit and try again.';
  return (err && (err.message || err.code)) || 'Something went wrong.';
}
