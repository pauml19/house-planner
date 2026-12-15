// Where things live in the kitchen (round 6 layout).
// Items keep a `spot`. Spots chosen before this layout are mapped to the new places,
// unless the person picked the spot themselves (then it is translated as closely as possible).

export const PLACES = [
  { id: 'knife-strip', label: 'Knife strip' },
  { id: 'crock', label: 'Utensil crock (counter)' },
  { id: 'stovetop', label: 'Stovetop' },
  { id: 'counter', label: 'Counter' },
  { id: 'shelf', label: 'Open shelf' },
  { id: 'rail', label: 'Hanging rail' },
  { id: 'drawer-cutlery', label: 'Drawer: cutlery' },
  { id: 'drawer-utensils', label: 'Drawer: utensils' },
  { id: 'drawer-gadgets', label: 'Drawer: gadgets' },
  { id: 'cab-pots', label: 'Cabinet: pots & pans' },
  { id: 'cab-baking', label: 'Cabinet: baking' },
  { id: 'cab-appliances', label: 'Cabinet: appliances' },
  { id: 'fridge', label: 'Fridge' },
];
const PLACE_IDS = new Set(PLACES.map(p => p.id));

// The new default place of every starter item.
const G = 'drawer-gadgets', U = 'drawer-utensils', P = 'cab-pots', B = 'cab-baking', A = 'cab-appliances';
export const DEFAULT_PLACE = {
  'chef-s-knife': 'knife-strip', 'paring-knife': 'knife-strip', 'bread-knife': 'knife-strip',
  'santoku-or-nakiri': 'knife-strip', 'boning-knife': 'knife-strip', 'honing-rod': 'knife-strip',
  'magnetic-knife-strip': 'knife-strip',
  'large-wooden-cutting-board': 'counter', 'plastic-board-for-raw-meat': 'counter', 'end-grain-cutting-board': 'counter',
  'kitchen-shears': G, 'whetstone': G,
  'non-stick-pan-28-cm': 'stovetop', 'stainless-steel-frying-pan': 'stovetop', 'saucepan-2-l': 'stovetop',
  'enamelled-dutch-oven': 'stovetop',
  'stockpot-6-8-l': P, 'saute-pan-with-lid': P, 'pressure-cooker-olla-expres': P, 'grill-pan': P,
  'cast-iron-pan': 'shelf', 'carbon-steel-wok': 'shelf', 'paellera': 'shelf',
  'rimmed-sheet-pans-2': B, 'oven-dish-fuente': B, 'parchment-paper': B, 'wire-cooling-rack': B, 'loaf-pan': B,
  'springform-pan': B, 'silicone-baking-mats': B, 'muffin-tin': B, 'pie-dish': B, 'trivets': B,
  'proofing-basket': 'shelf',
  'mixing-bowls-nesting-steel': P, 'colander': P, 'box-grater': P, 'mandoline-cut-glove': P, 'salad-spinner': P,
  'splatter-screen': P,
  'y-peeler': G, 'measuring-spoons': G, 'can-opener': G, 'microplane': G, 'bench-scraper': G, 'citrus-press': G,
  'garlic-press': G, 'whisk': G, 'instant-read-thermometer': G, 'hand-blender-turmix': G, 'labels-label-maker': G,
  'fine-mesh-strainer': U,
  'digital-kitchen-scale': 'counter', 'mortar-and-pestle-mortero': 'counter',
  'wooden-spoons': 'crock', 'silicone-spatula': 'crock',
  'turner': U, 'tongs': U, 'ladle': U, 'fish-spatula': U, 'spider-strainer': U, 'pastry-brush': U,
  'kitchen-tweezers': U, 'rolling-pin': U,
  'kettle': 'counter', 'toaster': 'counter', 'moka-pot-or-espresso-machine': 'counter', 'air-fryer': 'counter',
  'stand-mixer': 'counter', 'bread-box': 'counter', 'oil-dispenser-aceitera': 'counter', 'salt-cellar': 'counter',
  'food-processor': A, 'high-speed-blender': A, 'sous-vide': A, 'rice-cooker': A, 'pasta-machine': A,
  'vacuum-sealer': A, 'thermomix': A, 'gas-pizza-flatbread-oven': A,
  'glass-food-containers': 'shelf', 'spice-jars-and-rack': 'shelf', 'kitchen-timer': 'shelf',
  'oven-mitts': 'rail', 'tea-towels': 'rail', 'apron': 'rail',
  'cutlery-set': 'drawer-cutlery', 'serving-spoons': 'drawer-cutlery',
};

// Spots the starter items had before this layout (so we know which ones nobody changed).
const LEGACY = {"chef-s-knife":"knife-strip","paring-knife":"knife-strip","bread-knife":"knife-strip","large-wooden-cutting-board":"counter","plastic-board-for-raw-meat":"cabinet","kitchen-shears":"crock","honing-rod":"knife-strip","santoku-or-nakiri":"knife-strip","magnetic-knife-strip":"knife-strip","whetstone":"drawer","boning-knife":"knife-strip","end-grain-cutting-board":"counter","non-stick-pan-28-cm":"stovetop","stainless-steel-frying-pan":"stovetop","saucepan-2-l":"stovetop","stockpot-6-8-l":"cabinet","enamelled-dutch-oven":"stovetop","cast-iron-pan":"wall-shelf","saute-pan-with-lid":"cabinet","pressure-cooker-olla-expres":"cabinet","carbon-steel-wok":"wall-shelf","paellera":"wall-shelf","grill-pan":"cabinet","rimmed-sheet-pans-2":"cabinet","oven-dish-fuente":"cabinet","parchment-paper":"drawer","wire-cooling-rack":"cabinet","loaf-pan":"cabinet","springform-pan":"cabinet","silicone-baking-mats":"drawer","muffin-tin":"cabinet","pie-dish":"cabinet","proofing-basket":"wall-shelf","mixing-bowls-nesting-steel":"cabinet","colander":"cabinet","y-peeler":"drawer","measuring-spoons":"drawer","can-opener":"drawer","box-grater":"cabinet","digital-kitchen-scale":"counter","microplane":"crock","fine-mesh-strainer":"wall-shelf","bench-scraper":"drawer","citrus-press":"drawer","mortar-and-pestle-mortero":"counter","mandoline-cut-glove":"cabinet","salad-spinner":"cabinet","garlic-press":"drawer","wooden-spoons":"crock","silicone-spatula":"crock","turner":"crock","tongs":"crock","ladle":"crock","whisk":"crock","instant-read-thermometer":"drawer","fish-spatula":"crock","spider-strainer":"crock","splatter-screen":"wall-shelf","rolling-pin":"drawer","pastry-brush":"crock","kitchen-tweezers":"crock","kettle":"counter","hand-blender-turmix":"cabinet","food-processor":"cabinet","air-fryer":"counter","moka-pot-or-espresso-machine":"counter","toaster":"counter","stand-mixer":"counter","high-speed-blender":"counter","sous-vide":"drawer","rice-cooker":"counter","pasta-machine":"cabinet","vacuum-sealer":"cabinet","thermomix":"counter","gas-pizza-flatbread-oven":"counter","glass-food-containers":"cabinet","oven-mitts":"drawer","tea-towels":"drawer","trivets":"drawer","spice-jars-and-rack":"wall-shelf","oil-dispenser-aceitera":"counter","salt-cellar":"counter","kitchen-timer":"wall-shelf","labels-label-maker":"drawer","bread-box":"counter","apron":"wall-shelf"};

function translateOld(spot, categoryId) {
  if (spot === 'wall-shelf') return 'shelf';
  if (spot === 'drawer') return categoryId === 'utensils' ? 'drawer-utensils' : 'drawer-gadgets';
  if (spot === 'cabinet') return categoryId === 'appliances' ? 'cab-appliances' : categoryId === 'baking' ? 'cab-baking' : 'cab-pots';
  return PLACE_IDS.has(spot) ? spot : 'drawer-gadgets';
}

// The place an item lives now. `spotV: 2` marks a spot chosen in the new layout.
export function placeOf(n) {
  if (n.spotV === 2 && PLACE_IDS.has(n.spot)) return n.spot;
  if (DEFAULT_PLACE[n.id] && (!n.spot || LEGACY[n.id] === n.spot || n.spot === DEFAULT_PLACE[n.id])) return DEFAULT_PLACE[n.id];
  return translateOld(n.spot, n.categoryId);
}
