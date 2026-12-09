// Percentage weights land on the nearest weight ending in 5 (Glen, 2026-12-09).
import { calculateWeight } from '../src/utils/trackerHelpers.js';
import { prepare } from '../src/rules/app.js';
let bad = 0; const check = (l, ok, got) => { console.log((ok ? 'PASS ' : 'FAIL ') + l + (ok ? '' : ` (${JSON.stringify(got)})`)); bad += ok ? 0 : 1; };
for (const [max, pct, want] of [[300, 65, 195], [400, 65, 265], [300, 70, 215], [200, 50, 105], [315, 80, 255], [225, 75, 165], [100, 30, 35], [135, 100, 135]]) {
  const got = calculateWeight(max, pct);
  check(`${pct}% of ${max} = ${max * pct / 100} -> ${want}`, got === want, got);
}
for (let w = 20; w <= 600; w += 0.5) {
  const got = calculateWeight(w, 100);
  if (got % 10 !== 5 || Math.abs(got - w) > 5) { check(`${w} lands within 5 on a 5`, false, got); break; }
}
check('no max is no weight', calculateWeight(0, 65) === 0, calculateWeight(0, 65));
check('every weight from 20 to 600 lands on a 5, never more than 5 away', bad === 0);
const ex = { name: 'Back Squat', isPercentageBased: true, baseMax: 'squat', sets: [{ reps: 15, percentage: 65 }], reps: '15' };
const e = JSON.parse(prepare(JSON.stringify({ program: { allWorkouts: { '1-1': [{ type: 'superset', exercises: [ex] }] } }, week: 1, day: 1, maxes: { squat: 300 } })))[0].exercises[0];
check('the app shows 195 for 65% of a 300 squat', e.rows[0].fields[0].hint === '195', e.rows[0]);
console.log(bad ? `${bad} failed` : '0 failed'); process.exit(bad ? 1 : 0);
