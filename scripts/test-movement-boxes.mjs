// Movement: a box only for what the coach wrote (Glen, 2026-12-08).
import { prepare } from '../src/rules/app.js';
let failed = 0;
const check = (name, ok) => { if (!ok) { failed++; console.log('FAIL', name); } };
const day = (exercises, type = 'movement') => JSON.parse(prepare(JSON.stringify({
  program: { allWorkouts: { '1-1': [{ type, exercises }] } }, week: 1, day: 1 })))[0].exercises;
const labels = (e) => e.rows.map((r) => r.label);
const [cat, needle, plank, walk] = day([
  { name: 'Cat-Cow Stretch', reps: '5', setsCount: '1', sets: [] },
  { name: 'Thread the Needle', reps: '5', setsCount: '1', duration: '', durationUnit: 'sec', sets: [] },
  { name: 'Elbow Plank', reps: '', setsCount: '1', duration: '60', durationUnit: 'sec', sets: [] },
  { name: 'Walk', setsCount: '1', sets: [] },
]);
check('reps only: no boxes', labels(cat).length === 0);
check('empty duration: no boxes', labels(needle).length === 0);
check('a hold: seconds only', JSON.stringify(labels(plank)) === '["Seconds"]');
check('nothing written: both', labels(walk).length === 2);
const [row] = day([{ name: 'Row', reps: '5', setsCount: '1', sets: [] }], 'conditioning');
check('conditioning unchanged: both', labels(row).length === 2);
console.log(`movement boxes: ${failed} failed`);
process.exit(failed ? 1 : 0);
