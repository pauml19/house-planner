// Data layer. Uses Firebase when js/firebase-config.js is filled in;
// otherwise runs a demo in memory (nothing saved) so the app can be tried locally.

import { firebaseConfig } from './firebase-config.js';
import { SEED_CATEGORIES, seedNeeds } from './seed.js';

const SDK = 'https://www.gstatic.com/firebasejs/13.5.1';

// Add ?demo to the address to try the app without touching the real data.
const forceDemo = new URLSearchParams(location.search).has('demo');

export const isConfigured = !forceDemo && Boolean(
  firebaseConfig && firebaseConfig.apiKey && !String(firebaseConfig.apiKey).startsWith('PASTE'));

let fb = null;
let reportError = err => console.error(err);
export const onWriteError = fn => { reportError = fn; };
const guard = p => { Promise.resolve(p).catch(err => reportError(err)); };

// Firestore rejects undefined; drop it, and never store the id inside the doc.
const clean = obj => { const o = JSON.parse(JSON.stringify(obj)); delete o.id; return o; };

// Turn Firestore Timestamps into ISO strings so the app only sees plain data.
const plain = (id, data) => {
  const out = { id };
  for (const [k, v] of Object.entries(data || {})) {
    out[k] = v && typeof v.toDate === 'function' ? v.toDate().toISOString() : v;
  }
  return out;
};

export async function init() {
  if (!isConfigured) { memSeed(); return; }
  const [A, Au, F] = await Promise.all([
    import(`${SDK}/firebase-app.js`),
    import(`${SDK}/firebase-auth.js`),
    import(`${SDK}/firebase-firestore.js`),
  ]);
  const app = A.initializeApp(firebaseConfig);
  let db;
  try {
    db = F.initializeFirestore(app, { localCache: F.persistentLocalCache({ tabManager: F.persistentMultipleTabManager() }) });
  } catch {
    db = F.getFirestore(app);
  }
  fb = { auth: Au.getAuth(app), db, Au, F };
}

// ---------- auth

export function watchAuth(cb) {
  if (!fb) { cb({ email: 'demo mode', uid: 'demo', demo: true }); return; }
  fb.Au.onAuthStateChanged(fb.auth, u => cb(u ? { email: u.email, uid: u.uid } : null));
}
export const login = (email, password) => fb.Au.signInWithEmailAndPassword(fb.auth, email, password);
export const logout = () => (fb ? fb.Au.signOut(fb.auth) : location.reload());
export const resetPassword = email => fb.Au.sendPasswordResetEmail(fb.auth, email);

// ---------- reading

// Load the starter list the first time anyone signs in.
export async function ensureSeeded() {
  if (!fb) return;
  const { F, db } = fb;
  const metaRef = F.doc(db, 'meta', 'app');
  if ((await F.getDoc(metaRef)).exists()) return;
  const batch = F.writeBatch(db);
  for (const c of SEED_CATEGORIES) batch.set(F.doc(db, 'categories', c.id), clean(c));
  for (const n of seedNeeds()) batch.set(F.doc(db, 'needs', n.id), { ...clean(n), createdAt: F.serverTimestamp() });
  batch.set(metaRef, { seeded: true, setupDone: false, version: 1, seedVersion: 2, createdAt: F.serverTimestamp() });
  await batch.commit();
}

// Live updates: onData({ categories, needs, meta }) on every change.
export function subscribe(onData, onError) {
  if (!fb) {
    memListeners.add(onData);
    onData(memSnapshot());
    return () => memListeners.delete(onData);
  }
  const { F, db } = fb;
  const cur = { categories: null, needs: null, meta: null };
  const emit = () => { if (cur.categories && cur.needs && cur.meta) onData({ ...cur }); };
  const unsubs = [
    F.onSnapshot(F.collection(db, 'categories'), s => { cur.categories = s.docs.map(d => plain(d.id, d.data())); emit(); }, onError),
    F.onSnapshot(F.collection(db, 'needs'), s => { cur.needs = s.docs.map(d => plain(d.id, d.data())); emit(); }, onError),
    F.onSnapshot(F.doc(db, 'meta', 'app'), s => { cur.meta = plain('app', s.data()); emit(); }, onError),
  ];
  return () => unsubs.forEach(u => u());
}

// ---------- writing (fire and forget; failures go to onWriteError)

function write(col, id, patch) {
  if (!fb) return memSet(col, id, patch);
  const { F, db } = fb;
  guard(F.setDoc(F.doc(db, col, id), { ...clean(patch), updatedAt: F.serverTimestamp() }, { merge: true }));
}
function create(col, data) {
  if (!fb) { const id = 'x' + Math.random().toString(36).slice(2, 10); memSet(col, id, data); return id; }
  const { F, db } = fb;
  const ref = F.doc(F.collection(db, col));
  guard(F.setDoc(ref, { ...clean(data), createdAt: F.serverTimestamp(), updatedAt: F.serverTimestamp() }));
  return ref.id;
}
function remove(col, id) {
  if (!fb) return memDelete(col, id);
  const { F, db } = fb;
  guard(F.deleteDoc(F.doc(db, col, id)));
}

export const saveNeed = (id, patch) => write('needs', id, patch);
export const createNeed = data => create('needs', data);
export const deleteNeed = id => remove('needs', id);
export const saveCategory = (id, patch) => write('categories', id, patch);
export const createCategory = data => create('categories', data);
export const deleteCategory = id => remove('categories', id);
export const saveMeta = patch => write('meta', 'app', patch);

// ---------- demo mode (in memory)

const mem = { categories: new Map(), needs: new Map(), meta: new Map() };
const memListeners = new Set();

function memSeed() {
  for (const c of SEED_CATEGORIES) mem.categories.set(c.id, { ...c });
  for (const n of seedNeeds()) mem.needs.set(n.id, { ...n });
  mem.meta.set('app', { id: 'app', seeded: true, setupDone: false, seedVersion: 2 });
}
function memSnapshot() {
  return {
    categories: [...mem.categories.values()].map(x => ({ ...x })),
    needs: [...mem.needs.values()].map(x => ({ ...x })),
    meta: { ...mem.meta.get('app') },
  };
}
function memEmit() {
  queueMicrotask(() => { const s = memSnapshot(); memListeners.forEach(fn => fn(s)); });
}
function memSet(col, id, patch) {
  mem[col].set(id, { ...(mem[col].get(id) || {}), ...JSON.parse(JSON.stringify(patch)), id });
  memEmit();
}
function memDelete(col, id) {
  mem[col].delete(id);
  memEmit();
}
