// The builder's weight shows in the boxes, and a trainer's empty box logs it (Glen, 2026-12-08).
import { prepare, log } from '../src/rules/app.js';
let bad = 0; const check = (l, ok, got) => { console.log((ok ? 'PASS ' : 'FAIL ') + l + (ok ? '' : ` (${JSON.stringify(got)})`)); bad += ok ? 0 : 1; };
const program = { allWorkouts: { '1-1': [{ type: 'superset', exercises: [
  { name: '10 Degree Chest Press', setsCount: '3', reps: '15', weight: '15' },
  { name: 'Reverse Lunge (Bodyweight)', setsCount: '3', reps: '10', weight: 'bwt' },
  { name: 'Band Reverse Fly', setsCount: '3', reps: '25', weight: 'red band' }] }] } };
const base = { program, week: 1, day: 1, maxes: {} };
const ex = JSON.parse(prepare(JSON.stringify(base)))[0].exercises;
check('the chest press boxes show 15', ex[0].rows.every((r) => r.fields[0].name === 'weight' && r.fields[0].hint === '15'), ex[0].rows);
check('a band shows in the box', ex[2].rows[0].fields[0].hint === 'red band', ex[2].rows[0]);
const withLast = JSON.parse(prepare(JSON.stringify({ ...base, last: { '10 degree chest press': { weights: ['20', '20', '20'] } } })))[0].exercises[0];
const find = (o, n) => o && typeof o === 'object' ? (o.name === n ? o : Object.values(o).map((v) => find(v, n)).find(Boolean)) : null;
const run = (trainer, tracking = {}) => JSON.parse(log(JSON.stringify({ ...base, tracking: { 'complete-0-0': true, 'complete-0-1': true, 'complete-0-2': true, ...tracking }, profile: {}, minutes: 30, trainer })));
let out = run(true);
check('trainer, empty boxes: logs 15 lbs each set', JSON.stringify(find(out, '10 Degree Chest Press').weights) === '["15","15","15"]', find(out, '10 Degree Chest Press').weights);
check('trainer, body weight: no weight logged', find(out, 'Reverse Lunge (Bodyweight)').weights.every((w) => !w), find(out, 'Reverse Lunge (Bodyweight)').weights);
check('trainer, band: logs the band', find(out, 'Band Reverse Fly').weights[0] === 'red band', find(out, 'Band Reverse Fly').weights);
out = run(true, { '0-0-1-weight': '20' });
check('what the trainer typed wins', JSON.stringify(find(out, '10 Degree Chest Press').weights) === '["15","20","15"]', find(out, '10 Degree Chest Press').weights);
out = run(false);
check('on the client\'s own phone an empty box stays empty', find(out, '10 Degree Chest Press').weights.every((w) => !w), find(out, '10 Degree Chest Press').weights);
console.log(bad + ' failed');
