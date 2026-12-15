// Starter kitchen list, loaded into Firestore the first time anyone signs in.
// Each row: [name, icon, default priority, spot in the kitchen]
// Priorities are only defaults: change them in the app.

export const SEED_CATEGORIES = [
  { id: 'knives', name: 'Knives & cutting' },
  { id: 'cookware', name: 'Cookware' },
  { id: 'baking', name: 'Baking' },
  { id: 'prep', name: 'Prep' },
  { id: 'utensils', name: 'Cooking utensils' },
  { id: 'appliances', name: 'Small appliances' },
  { id: 'storage', name: 'Storage & other' },
].map((c, i) => ({ ...c, room: 'kitchen', order: i }));

const ITEMS = {
  knives: [
    ["Chef's knife", '🔪', 'must', 'knife-strip'],
    ['Paring knife', '🔪', 'must', 'knife-strip'],
    ['Bread knife', '🔪', 'must', 'knife-strip'],
    ['Large wooden cutting board', '🪵', 'must', 'counter'],
    ['Plastic board for raw meat', '🥩', 'must', 'cabinet'],
    ['Kitchen shears', '✂️', 'must', 'crock'],
    ['Honing rod', '🗡️', 'nice', 'knife-strip'],
    ['Santoku or nakiri', '🔪', 'nice', 'knife-strip'],
    ['Magnetic knife strip', '🧲', 'nice', 'knife-strip'],
    ['Whetstone', '🪨', 'capricho', 'drawer'],
    ['Boning knife', '🔪', 'capricho', 'knife-strip'],
    ['End-grain cutting board', '🪵', 'capricho', 'counter'],
  ],
  cookware: [
    ['Non-stick pan (28 cm)', '🍳', 'must', 'stovetop'],
    ['Stainless steel frying pan', '🍳', 'must', 'stovetop'],
    ['Saucepan (2 L)', '🍲', 'must', 'stovetop'],
    ['Stockpot (6–8 L)', '🍲', 'must', 'cabinet'],
    ['Enamelled Dutch oven', '🫕', 'nice', 'stovetop'],
    ['Cast-iron pan', '🍳', 'nice', 'wall-shelf'],
    ['Sauté pan with lid', '🥘', 'nice', 'cabinet'],
    ['Pressure cooker (olla exprés)', '♨️', 'nice', 'cabinet'],
    ['Carbon-steel wok', '🥡', 'capricho', 'wall-shelf'],
    ['Paellera', '🥘', 'capricho', 'wall-shelf'],
    ['Grill pan', '🥩', 'capricho', 'cabinet'],
  ],
  baking: [
    ['Rimmed sheet pans (×2)', '🍪', 'must', 'cabinet'],
    ['Oven dish (fuente)', '🍽️', 'must', 'cabinet'],
    ['Parchment paper', '📜', 'must', 'drawer'],
    ['Wire cooling rack', '🔲', 'nice', 'cabinet'],
    ['Loaf pan', '🍞', 'nice', 'cabinet'],
    ['Springform pan', '🍰', 'nice', 'cabinet'],
    ['Silicone baking mats', '🧇', 'nice', 'drawer'],
    ['Muffin tin', '🧁', 'capricho', 'cabinet'],
    ['Pie dish', '🥧', 'capricho', 'cabinet'],
    ['Proofing basket', '🧺', 'capricho', 'wall-shelf'],
  ],
  prep: [
    ['Mixing bowls (nesting, steel)', '🥣', 'must', 'cabinet'],
    ['Colander', '🍝', 'must', 'cabinet'],
    ['Y-peeler', '🥕', 'must', 'drawer'],
    ['Measuring spoons', '🥄', 'must', 'drawer'],
    ['Can opener', '🥫', 'must', 'drawer'],
    ['Box grater', '🧀', 'must', 'cabinet'],
    ['Digital kitchen scale', '⚖️', 'must', 'counter'],
    ['Microplane', '🍋', 'nice', 'crock'],
    ['Fine-mesh strainer', '🍵', 'nice', 'wall-shelf'],
    ['Bench scraper', '📐', 'nice', 'drawer'],
    ['Citrus press', '🍊', 'nice', 'drawer'],
    ['Mortar and pestle (mortero)', '🧄', 'nice', 'counter'],
    ['Mandoline + cut glove', '🥒', 'capricho', 'cabinet'],
    ['Salad spinner', '🥗', 'capricho', 'cabinet'],
    ['Garlic press', '🧄', 'capricho', 'drawer'],
  ],
  utensils: [
    ['Wooden spoons', '🥄', 'must', 'crock'],
    ['Silicone spatula', '🥄', 'must', 'crock'],
    ['Turner', '🍳', 'must', 'crock'],
    ['Tongs', '🦀', 'must', 'crock'],
    ['Ladle', '🍜', 'must', 'crock'],
    ['Whisk', '🥚', 'must', 'crock'],
    ['Instant-read thermometer', '🌡️', 'must', 'drawer'],
    ['Fish spatula', '🐟', 'nice', 'crock'],
    ['Spider strainer', '🕸️', 'nice', 'crock'],
    ['Splatter screen', '🛡️', 'nice', 'wall-shelf'],
    ['Rolling pin', '🥖', 'capricho', 'drawer'],
    ['Pastry brush', '🖌️', 'capricho', 'crock'],
    ['Kitchen tweezers', '🥢', 'capricho', 'crock'],
    ['Cutlery set', '🍴', 'must', 'drawer-cutlery'],
    ['Serving spoons', '🥄', 'nice', 'drawer-cutlery'],
  ],
  appliances: [
    ['Kettle', '🫖', 'must', 'counter'],
    ['Hand blender (túrmix)', '🌀', 'must', 'cabinet'],
    ['Food processor', '⚙️', 'nice', 'cabinet'],
    ['Air fryer', '🍟', 'nice', 'counter'],
    ['Moka pot or espresso machine', '☕', 'nice', 'counter'],
    ['Toaster', '🍞', 'nice', 'counter'],
    ['Stand mixer', '🎂', 'capricho', 'counter'],
    ['High-speed blender', '🥤', 'capricho', 'counter'],
    ['Sous vide', '💧', 'capricho', 'drawer'],
    ['Rice cooker', '🍚', 'capricho', 'counter'],
    ['Pasta machine', '🍝', 'capricho', 'cabinet'],
    ['Vacuum sealer', '🔒', 'capricho', 'cabinet'],
    ['Thermomix', '🤖', 'capricho', 'counter'],
    ['Gas pizza / flatbread oven', '🍕', 'capricho', 'counter'],
  ],
  storage: [
    ['Glass food containers', '🫙', 'must', 'cabinet'],
    ['Oven mitts', '🧤', 'must', 'drawer'],
    ['Tea towels', '🧻', 'must', 'drawer'],
    ['Trivets', '🟤', 'must', 'drawer'],
    ['Spice jars and rack', '🧂', 'nice', 'wall-shelf'],
    ['Oil dispenser (aceitera)', '🫒', 'nice', 'counter'],
    ['Salt cellar', '🧂', 'nice', 'counter'],
    ['Kitchen timer', '⏲️', 'nice', 'wall-shelf'],
    ['Labels / label maker', '🏷️', 'capricho', 'drawer'],
    ['Bread box', '🍞', 'capricho', 'counter'],
    ['Apron', '🧑‍🍳', 'capricho', 'wall-shelf'],
  ],
};

// Added after the first version; existing databases get them once (see addNewStarterItems).
export const SEED_V2 = ['cutlery-set', 'serving-spoons'];

export const slug = s => s.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '')
  .replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');

export function seedNeeds() {
  const out = [];
  for (const [categoryId, rows] of Object.entries(ITEMS)) {
    rows.forEach(([name, icon, priority, spot], i) => out.push({
      id: slug(name), room: 'kitchen', categoryId, name, icon, priority, spot,
      status: 'undecided', note: '', options: [], order: i,
    }));
  }
  return out;
}
