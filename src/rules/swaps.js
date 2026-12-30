// Exercise swaps: what a client can switch to, and for how long. The website and the
// iPhone app both use this file.

// Programs change every 4 weeks. A swap lasts to the end of the 4 weeks it was made in,
// then the coach's next block comes back: swapped in week 3, back to the plan in week 5.
export const BLOCK_WEEKS = 4;
export const swapLastWeek = (fromW) => Math.ceil((parseInt(fromW, 10) || 1) / BLOCK_WEEKS) * BLOCK_WEEKS;

/** Does a saved swap apply to this week and day? Old swaps with no start apply everywhere. */
export function swapApplies(swap, week, day) {
  const fw = parseInt(swap?.fromW, 10);
  if (!fw) return true;
  const w = parseInt(week, 10) || 1;
  const fd = parseInt(swap.fromD, 10) || 1;
  const started = w > fw || (w === fw && (parseInt(day, 10) || 1) >= fd);
  return started && w <= swapLastWeek(fw);
}

const str = (v) => String(v ?? '').trim();

/** Exercises to offer instead of `name`: typed search first, otherwise the same kind of move. */
export function swapChoices(list, name, query) {
  const all = Array.isArray(list) ? list : [];
  const self = str(name).toLowerCase();
  const q = str(query).toLowerCase();
  // The coach's own exercise is on the list too, first: picking it keeps the exercise and changes
  // only the amount (Glen, 2026-12-30: "I tried swapping it for assault bike again to change the calories").
  const cur = all.find((e) => e.name.toLowerCase() === self);
  const first = (rs) => (cur ? [cur, ...rs] : rs);
  if (q) return { heading: 'Matches', results: first(all.filter((e) => e.name.toLowerCase().includes(q) && e.name.toLowerCase() !== self)).filter((e) => e !== cur || e.name.toLowerCase().includes(q)).slice(0, 40) };
  const cat = cur?.category;
  if (!cat) return { heading: 'Search for an exercise', results: [] };
  const mvs = cur.movement || [];
  // The most specific movement tag first: core moves are tagged broad-to-narrow
  // (['Core','Obliques']), and all 178 core moves is too many to choose from.
  const narrow = mvs.length > 1 ? mvs[mvs.length - 1] : mvs[0];
  const broad = mvs[0];
  const sameCat = (e) => e.category === cat && e.name.toLowerCase() !== self;
  const byTag = (tag) => all.filter((e) => sameCat(e) && (!tag || (e.movement || []).includes(tag)));
  let results;
  if (mvs.length) {
    results = byTag(narrow);
    if (results.length < 5 && broad !== narrow) results = byTag(broad);
  } else if (cur.sub) {
    // Warm-ups and cool-downs have no movement tags: their subcategory is the pattern.
    results = all.filter((e) => sameCat(e) && e.sub === cur.sub);
    if (results.length < 5) results = all.filter(sameCat);
  } else results = all.filter(sameCat);
  return { heading: 'Similar exercises', results: first(results) };
}
