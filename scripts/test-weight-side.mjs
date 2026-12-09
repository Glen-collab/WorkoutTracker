// The side goes with the weight: "65 lbs each arm" (Glen, 2026-12-09), and "Counts as" matches the tonnage.
import { prepare, counts } from '../src/rules/app.js';
let bad = 0; const check = (l, ok, got) => { console.log((ok ? 'PASS ' : 'FAIL ') + l + (ok ? '' : ` (${JSON.stringify(got)})`)); bad += ok ? 0 : 1; };
const list = [
  { name: 'Dumbbell Single Arm Row', setsCount: '3', reps: '15', weight: '65', qualifier: 'each arm' },
  { name: 'Single Leg Cable Split Squat', setsCount: '3', reps: '15', weight: '60', qualifier: 'each leg' },
  { name: 'Dumbbell Lateral Raise', setsCount: '3', reps: '15', weight: '20' },
  { name: 'Dumbbell Lateral Raise', setsCount: '3', reps: '15', weight: '20', qualifier: 'each arm' },
  { name: 'Dumbbell Split Squat', setsCount: '3', reps: '10', weight: '50', qualifier: 'each leg' },
  { name: 'Seated V-Bar Row', setsCount: '3', reps: '15', weight: '115' },
  { name: 'Dumbbell Single Arm Row', setsCount: '3', reps: '15', qualifier: 'each arm' },
  { name: 'Crunches', setsCount: '3', reps: '50', weight: 'bw', bodyweightPct: '25' },
];
const ex = JSON.parse(prepare(JSON.stringify({ program: { allWorkouts: { '1-1': [{ type: 'superset', exercises: list }] } }, week: 1, day: 1, maxes: {} })))[0].exercises;
const want = ['3 sets of 15, 65 lbs each arm', '3 sets of 15, 60 lbs each leg', '3 sets of 15, 20 lbs in each hand', '3 sets of 15, 20 lbs each arm',
  '3 sets of 10 each leg, 50 lbs in each hand', '3 sets of 15, weight: 115 lbs', '3 sets of 15 each arm', '3 sets of 50, body weight'];
want.forEach((w, i) => check(`${list[i].name} ${list[i].qualifier || ''} reads "${w}"`, ex[i].target === w, ex[i].target));
check('the box label word comes with it', ex[0].side === 'each arm' && ex[2].side === 'in each hand' && ex[5].side === '', ex.map((e) => e.side));
const c = (e) => JSON.parse(counts(JSON.stringify({ exercise: e, blockType: 'superset', maxes: { squat: 300 } })));
const row = c(list[0]); check('row counts 65 x 15 x 2 a set, 5,850 in all', row.factor === 2 && row.lbs === 5850 && row.weight === 65 && row.reps === 15, row);
const split = c(list[1]); check('cable split squat each leg counts 5,400', split.lbs === 5400 && split.factor === 2, split);
const lat = c(list[2]); check('two-dumbbell lateral raise counts 1,800', lat.lbs === 1800 && lat.factor === 2, lat);
check('dumbbell split squat each leg: 50 x 10 x 4', c(list[4]).factor === 4 && c(list[4]).lbs === 6000, c(list[4]));
check('V-bar row x 1', c(list[5]).factor === 1 && c(list[5]).lbs === 5175, c(list[5]));
check('crunches: 25% of body weight, nothing in lbs here', c(list[7]).bodyPct === 25 && c(list[7]).lbs === 0, c(list[7]));
const sq = c({ name: 'Back Squat', setsCount: '3', reps: '15', isPercentageBased: true, baseMax: 'squat', sets: [1, 2, 3].map(() => ({ reps: 15, percentage: 65 })) });
check('back squat 65% of 300: 8,775 and no plain formula', sq.lbs === 8775 && sq.weight === 0, sq);
console.log(bad + ' failed');
