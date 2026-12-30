// A bike swapped for calories, and the coach's own exercise picked again to change the amount
// (Glen, 2026-12-30: Assault Bike 3 x 25 cal on Stay Fit; "I couldn't get assault bike on there ...
// there wasn't calories on the reps, time or distance ... only one block for the sets instead of three").
import { prepare } from '../src/rules/app.js';
import { swapChoices } from '../src/rules/swaps.js';
let bad = 0; const check = (l, ok, got) => { console.log((ok ? 'PASS ' : 'FAIL ') + l + (ok ? '' : ` (${JSON.stringify(got)})`)); bad += ok ? 0 : 1; };
const day = (type, ex, swap) => JSON.parse(prepare(JSON.stringify({ program: { allWorkouts: { '1-1': [{ type, exercises: [ex] }] } }, week: 1, day: 1, maxes: {},
  swaps: swap ? { [ex.name.toLowerCase()]: { fromW: 1, fromD: 1, ...swap } } : {} })))[0].exercises[0];
const boxes = (e) => e.rows.map((r) => `${r.label}:${r.fields.map((f) => `${f.name}=${f.hint}`).join('+')}`);
const bike = { name: 'Assault Bike', setsCount: '3', calories: '25' };

const plain = day('conditioning', bike);
let ex = day('conditioning', bike, { name: 'Assault Bike', sets: '3', calories: '30' });
check('same bike, 30 cal: a time and calories box each set, like the coach\'s', boxes(ex).length === 3 && boxes(ex)[0] === boxes(plain)[0].replace('25', '30'), [boxes(ex), boxes(plain)]);
check('...the target says 30 cal', /30 cal/.test(ex.target) && !/25/.test(ex.target), ex.target);
check('...the swap screen starts from 30 cal next time', ex.amount.calories === '30' && ex.amount.sets === '3', ex.amount);
ex = day('conditioning', bike, { name: 'Air Bike', sets: '3', calories: '20' });
check('air bike for 20 cal: 3 sets with calories', boxes(ex).length === 3 && boxes(ex).every((b) => b.includes('calories=20 cal')), boxes(ex));
ex = day('conditioning', bike, { name: 'Air Bike', sets: '3', reps: '25' });
check('air bike with the number in reps: still a box each set', boxes(ex).length === 3, boxes(ex));
ex = day('circuit', bike, { name: 'Air Bike', sets: '1', calories: '15' });
check('in a circuit: one calories box', boxes(ex).length === 1 && boxes(ex)[0].includes('calories=15 cal'), boxes(ex));
ex = day('straight-set', { name: 'Bench Press', setsCount: '3', reps: '10', weight: '135' }, { name: 'Rowing Machine', sets: '3', calories: '12' });
check('a rower for calories in a strength block: calories each set', boxes(ex).length === 3 && boxes(ex)[0].includes('12 cal'), boxes(ex));

const list = [{ name: 'Assault Bike', category: 'Cardio', movement: ['Bike'] }, { name: 'Air Bike', category: 'Cardio', movement: ['Bike'] },
  { name: 'Echo Bike', category: 'Cardio', movement: ['Bike'] }, { name: 'Bench Press', category: 'Strength', movement: ['Push'] }];
const sug = swapChoices(list, 'Assault Bike', '');
check('the coach\'s own exercise is first on the list', sug.results[0].name === 'Assault Bike' && sug.results.map((e) => e.name).includes('Air Bike'), sug.results.map((e) => e.name));
check('...and only once', sug.results.filter((e) => e.name === 'Assault Bike').length === 1);
check('search finds it too', swapChoices(list, 'Assault Bike', 'assault').results[0]?.name === 'Assault Bike', swapChoices(list, 'Assault Bike', 'assault').results);
check('a search that doesn\'t match leaves it off', !swapChoices(list, 'Assault Bike', 'echo').results.some((e) => e.name === 'Assault Bike'), swapChoices(list, 'Assault Bike', 'echo').results);
console.log(`${bad} failed`);
