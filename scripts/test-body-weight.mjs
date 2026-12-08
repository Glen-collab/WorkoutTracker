// BWT in the builder's weight box reads "Body weight" to the client (Glen, 2026-12-08).
import { prepare, weightText } from '../src/rules/app.js';
let bad = 0; const check = (l, ok, got) => { console.log((ok ? 'PASS ' : 'FAIL ') + l + (ok ? '' : ` (${got})`)); bad += ok ? 0 : 1; };
for (const [v, want] of [['BWT', 'Body weight'], ['bw', 'Body weight'], ['Bodyweight', 'Body weight'], ['body weight', 'Body weight'], ['135', '135 lbs'], ['25-35', '25-35'], ['Yellow band', 'Yellow band'], ['', '']])
  check(`"${v}" reads "${want}"`, weightText(v) === want, weightText(v));
const day = (type, ex) => JSON.parse(prepare(JSON.stringify({ program: { allWorkouts: { '1-1': [{ type, exercises: [ex] }] } }, week: 1, day: 1, maxes: {} })))[0].exercises[0];
const dips = day('superset', { name: 'Dips', setsCount: '3', reps: '12', weight: 'BWT' });
check('3 x 12 dips at BWT: "3 sets of 12, body weight"', /body weight/.test(dips.target) && !/BWT/.test(dips.target), dips.target);
const press = day('superset', { name: 'DB Chest Press', setsCount: '3', reps: '15', weight: '35' });
check('a number gets lbs', /35 lbs/.test(press.target), press.target);
const plank = day('superset', { name: 'Plank', setsCount: '3', duration: '30', durationUnit: 'sec', weight: 'BWT' });
check('a plank at BWT asks no weight per set', !JSON.stringify(plank.rows).includes('"weight"') && !JSON.stringify(plank).includes('BWT'), JSON.stringify(plank.rows) + ' ' + plank.target);
check('body-weight dips ask only reps', dips.rows.every((r) => r.fields.map((f) => f.name).join() === 'reps'), JSON.stringify(dips.rows));
check('a pressed weight still asks weight and reps', press.rows.every((r) => r.fields.map((f) => f.name).join() === 'weight,reps'), JSON.stringify(press.rows));
console.log(bad + ' failed');
