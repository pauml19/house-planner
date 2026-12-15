// Labels and the budget maths.

export const ROOM = 'kitchen';

export const STATUSES = [
  { id: 'have', label: 'Have', icon: '✅' },
  { id: 'want', label: 'Want', icon: '⭐' },
  { id: 'undecided', label: 'Undecided', icon: '❔' },
  { id: 'skip', label: 'Skip', icon: '🚫' },
];

export const PRIORITIES = [
  { id: 'must', label: 'Must' },
  { id: 'nice', label: 'Nice' },
  { id: 'capricho', label: 'Capricho' },
];

export const LEVELS = [
  { id: 'pick', label: 'Pick', long: 'Pick: the one to buy' },
  { id: 'premium', label: 'Premium', long: 'Premium: someday upgrade' },
];

// Places in the (phase 2) kitchen scene.
export const SPOTS = [
  { id: 'knife-strip', label: 'Knife strip' },
  { id: 'stovetop', label: 'Stovetop' },
  { id: 'wall-shelf', label: 'Wall shelf' },
  { id: 'counter', label: 'Counter' },
  { id: 'crock', label: 'Utensil crock' },
  { id: 'drawer', label: 'Drawer' },
  { id: 'fridge', label: 'Fridge' },
  { id: 'cabinet', label: 'Under the counter' },
];

export const label = (list, id) => (list.find(x => x.id === id) || {}).label || id || '';

// The cheapest Pick product that has a price.
export function cheapestPick(need) {
  const picks = (need.options || []).filter(o => o.level === 'pick' && o.price != null);
  if (!picks.length) return null;
  return picks.reduce((a, b) => (b.price < a.price ? b : a));
}

export function budget(needs) {
  const res = {
    toBuy: 0,
    priorities: Object.fromEntries(PRIORITIES.map(p => [p.id, { total: 0, items: [], unpriced: 0 }])),
    premium: { total: 0, count: 0 },
    spent: { total: 0, count: 0 },
  };
  for (const n of needs) {
    const options = n.options || [];
    if (n.status === 'want') {
      const bucket = res.priorities[n.priority] || res.priorities.nice;
      const pick = cheapestPick(n);
      bucket.items.push({ need: n, option: pick });
      if (pick) { bucket.total += pick.price; res.toBuy += pick.price; } else bucket.unpriced++;
    }
    if (n.status !== 'skip') {
      for (const o of options) {
        if (o.level === 'premium' && o.price != null && !o.got) { res.premium.total += o.price; res.premium.count++; }
      }
    }
    for (const o of options) {
      if (o.got && o.paid != null) { res.spent.total += o.paid; res.spent.count++; }
    }
  }
  return res;
}
