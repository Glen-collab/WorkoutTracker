// A percentage lift with no max says which max it needs, so the app can ask right there (Glen, 2026-12-09).
import { prepare } from '../src/rules/app.js';
let bad = 0; const check = (l, ok, got) => { console.log((ok ? 'PASS ' : 'FAIL ') + l + (ok ? '' : ` (${JSON.stringify(got)})`)); bad += ok ? 0 : 1; };
const pct = (name, baseMax) => ({ name, setsCount: '3', reps: '10', isPercentageBased: true, baseMax, sets: [1, 2, 3].map(() => ({ reps: 10, percentage: 65 })) });
const list = [pct('Back Squat', 'squat'), pct('RDL', 'squat'), pct('Barbell Bench Press'), pct('Power Clean', 'powerClean'), pct('Lunge', 'manual'),
  { name: 'Seated V-Bar Row', setsCount: '3', reps: '15', weight: '115' }];
const run = (maxes) => JSON.parse(prepare(JSON.stringify({ program: { allWorkouts: { '1-1': [{ type: 'straight-set', exercises: list }] } }, week: 1, day: 1, maxes })))[0].exercises;
let ex = run({});
check('no maxes: squat, squat, bench, clean asked for', ex.slice(0, 4).map((e) => e.needsMax).join() === 'squat,squat,bench,clean', ex.map((e) => e.needsMax));
check('pick-your-weight and a plain lift ask for nothing', ex[4].needsMax === '' && ex[5].needsMax === '', [ex[4].needsMax, ex[5].needsMax]);
ex = run({ squat: 300, bench: 0, clean: 200 });
check('with a squat max: weights, and no ask', ex[0].needsMax === '' && ex[0].rows[0].fields[0].hint === '195', ex[0]);
check('bench still asked for at 0', ex[2].needsMax === 'bench', ex[2].needsMax);
console.log(bad + ' failed');
